"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword, generateToken, hashToken } from "@/lib/auth/password";
import { createSession, destroySession, getCurrentUser } from "@/lib/auth/session";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { sendVerificationEmail, sendPasswordResetEmail } from "@/lib/email";
import {
  registerSchema,
  b2bRegisterSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/lib/validation";

export type ActionState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

// ── Register (B2C) ────────────────────────────────────────────
export async function registerAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ip = await clientIp();
  if (!rateLimit(`register:${ip}`, LIMITS.auth).ok) {
    return { ok: false, message: "Too many attempts. Please try again later." };
  }

  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors };
  }
  const { name, email, phone, password } = parsed.data;

  const existing = await db.user.findFirst({
    where: { OR: [{ email }, { phone }] },
    select: { id: true, email: true },
  });
  if (existing) {
    return {
      ok: false,
      message:
        existing.email === email
          ? "An account with this email already exists. Try logging in."
          : "An account with this mobile number already exists.",
    };
  }

  const user = await db.user.create({
    data: {
      name,
      email,
      phone,
      passwordHash: await hashPassword(password),
      role: "B2C_CUSTOMER",
      customerProfile: { create: {} },
    },
  });

  // email verification token
  const { raw, hash } = generateToken();
  await db.authToken.create({
    data: {
      userId: user.id,
      type: "EMAIL_VERIFICATION",
      tokenHash: hash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  await sendVerificationEmail(email, raw);
  await audit({ actorId: user.id, action: "user.register", entity: "user", entityId: user.id, ip });

  await createSession(user.id, user.role);
  redirect("/account?welcome=1");
}

// ── Register (B2B) ────────────────────────────────────────────
export async function registerB2BAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ip = await clientIp();
  if (!rateLimit(`register:${ip}`, LIMITS.auth).ok) {
    return { ok: false, message: "Too many attempts. Please try again later." };
  }

  const parsed = b2bRegisterSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors };
  }
  const data = parsed.data;

  const existing = await db.user.findFirst({
    where: { OR: [{ email: data.email }, { phone: data.phone }] },
    select: { id: true },
  });
  if (existing) {
    return { ok: false, message: "An account with this email or mobile already exists." };
  }

  const user = await db.user.create({
    data: {
      name: data.name,
      email: data.email,
      phone: data.phone,
      passwordHash: await hashPassword(data.password),
      role: "B2B_CUSTOMER",
      businessProfile: {
        create: {
          businessName: data.businessName,
          businessType: data.businessType,
          gstin: data.gstin,
          contactPerson: data.contactPerson || data.name,
          contactPhone: data.phone,
          drugLicenseNo: data.drugLicenseNo || null,
          status: "PENDING",
        },
      },
    },
  });

  const { raw, hash } = generateToken();
  await db.authToken.create({
    data: {
      userId: user.id,
      type: "EMAIL_VERIFICATION",
      tokenHash: hash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  await sendVerificationEmail(data.email, raw);
  await audit({
    actorId: user.id,
    action: "user.register_b2b",
    entity: "user",
    entityId: user.id,
    meta: { businessName: data.businessName, gstin: data.gstin },
    ip,
  });

  await createSession(user.id, user.role);
  redirect("/b2b/dashboard?registered=1");
}

// ── Login ─────────────────────────────────────────────────────
export async function loginAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ip = await clientIp();
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors };
  }
  const { email, password } = parsed.data;

  if (!rateLimit(`login:${ip}:${email}`, LIMITS.auth).ok) {
    return { ok: false, message: "Too many login attempts. Please wait 15 minutes." };
  }

  const user = await db.user.findUnique({ where: { email } });
  // constant-shape response to avoid user enumeration
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { ok: false, message: "Invalid email or password." };
  }
  if (user.status === "SUSPENDED") {
    return { ok: false, message: "This account has been suspended. Contact support." };
  }

  await createSession(user.id, user.role);
  await audit({ actorId: user.id, action: "user.login", entity: "user", entityId: user.id, ip });

  const next = formData.get("next");
  const target =
    typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
      ? next
      : ["SUPER_ADMIN", "ADMIN", "PRODUCT_MANAGER", "INVENTORY_MANAGER", "ORDER_MANAGER", "SUPPORT_EXECUTIVE"].includes(user.role)
        ? "/admin"
        : user.role === "B2B_CUSTOMER"
          ? "/b2b/dashboard"
          : "/account";
  redirect(target);
}

// ── Logout ────────────────────────────────────────────────────
export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

// ── Forgot password ───────────────────────────────────────────
export async function forgotPasswordAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ip = await clientIp();
  if (!rateLimit(`forgot:${ip}`, LIMITS.forgot).ok) {
    return { ok: false, message: "Too many requests. Please try again later." };
  }

  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors };
  }

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (user) {
    const { raw, hash } = generateToken();
    await db.authToken.create({
      data: {
        userId: user.id,
        type: "PASSWORD_RESET",
        tokenHash: hash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    await sendPasswordResetEmail(user.email, raw);
  }
  // Same response whether or not the account exists
  return {
    ok: true,
    message: "If an account exists for that email, a reset link has been sent.",
  };
}

// ── Reset password ────────────────────────────────────────────
export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors };
  }

  const tokenHash = hashToken(parsed.data.token);
  const token = await db.authToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!token || token.type !== "PASSWORD_RESET" || token.usedAt || token.expiresAt < new Date()) {
    return { ok: false, message: "This reset link is invalid or has expired. Request a new one." };
  }

  await db.$transaction([
    db.user.update({
      where: { id: token.userId },
      data: { passwordHash: await hashPassword(parsed.data.password) },
    }),
    db.authToken.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
  ]);
  await audit({
    actorId: token.userId,
    action: "user.password_reset",
    entity: "user",
    entityId: token.userId,
  });

  return { ok: true, message: "Password updated. You can now log in." };
}

// ── Verify email ──────────────────────────────────────────────
export async function verifyEmailToken(rawToken: string): Promise<boolean> {
  const token = await db.authToken.findUnique({ where: { tokenHash: hashToken(rawToken) } });
  if (!token || token.type !== "EMAIL_VERIFICATION" || token.usedAt || token.expiresAt < new Date()) {
    return false;
  }
  await db.$transaction([
    db.user.update({ where: { id: token.userId }, data: { emailVerified: new Date() } }),
    db.authToken.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
  ]);
  return true;
}

// ── Profile update ────────────────────────────────────────────
export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in." };

  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  if (name.length < 2) return { ok: false, errors: { name: ["Name is too short"] } };
  if (phone && !/^[6-9]\d{9}$/.test(phone)) {
    return { ok: false, errors: { phone: ["Enter a valid 10-digit mobile number"] } };
  }

  if (phone) {
    const taken = await db.user.findFirst({
      where: { phone, id: { not: user.id } },
      select: { id: true },
    });
    if (taken) return { ok: false, errors: { phone: ["This mobile number is already in use"] } };
  }

  await db.user.update({
    where: { id: user.id },
    data: { name, phone: phone || null },
  });
  return { ok: true, message: "Profile updated." };
}

// ── Change password ───────────────────────────────────────────
export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in." };

  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  if (next.length < 8 || !/[a-zA-Z]/.test(next) || !/\d/.test(next)) {
    return {
      ok: false,
      errors: { newPassword: ["Min 8 characters with at least one letter and one number"] },
    };
  }
  if (!(await verifyPassword(current, user.passwordHash))) {
    return { ok: false, errors: { currentPassword: ["Current password is incorrect"] } };
  }

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(next) },
  });
  await audit({ actorId: user.id, action: "user.password_change", entity: "user", entityId: user.id });
  return { ok: true, message: "Password changed successfully." };
}
