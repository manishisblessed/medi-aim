"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { audit } from "@/lib/audit";
import type { Role } from "@prisma/client";
import type { ActionState } from "@/lib/actions/auth";

const ASSIGNABLE_ROLES = [
  "ADMIN",
  "PRODUCT_MANAGER",
  "INVENTORY_MANAGER",
  "ORDER_MANAGER",
  "SUPPORT_EXECUTIVE",
] as const;

async function requireSuperAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "SUPER_ADMIN") return null;
  return user;
}

const staffSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile").optional().or(z.literal("")),
  role: z.enum(ASSIGNABLE_ROLES),
  password: z
    .string()
    .min(10, "At least 10 characters")
    .max(100)
    .regex(/[a-z]/, "Include a lowercase letter")
    .regex(/[A-Z]/, "Include an uppercase letter")
    .regex(/\d/, "Include a digit"),
});

export async function createStaff(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireSuperAdmin();
  if (!admin) return { ok: false, message: "Only the super admin can manage staff." };

  const parsed = staffSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  const exists = await db.user.findUnique({ where: { email: d.email } });
  if (exists) return { ok: false, message: "An account with this email already exists." };

  const staff = await db.user.create({
    data: {
      name: d.name,
      email: d.email,
      phone: d.phone || null,
      role: d.role,
      status: "ACTIVE",
      emailVerified: new Date(), // staff accounts are created by the super admin
      passwordHash: await hashPassword(d.password),
    },
  });

  await audit({
    actorId: admin.id,
    action: "staff.create",
    entity: "user",
    entityId: staff.id,
    meta: { email: d.email, role: d.role },
  });
  revalidatePath("/admin/staff");
  return { ok: true, message: `Staff account created for ${d.name}. Share the password securely.` };
}

export async function setStaffRole(userId: string, role: Role): Promise<ActionState> {
  const admin = await requireSuperAdmin();
  if (!admin) return { ok: false, message: "Only the super admin can manage staff." };
  if (userId === admin.id) return { ok: false, message: "You cannot change your own role." };
  if (!(ASSIGNABLE_ROLES as readonly string[]).includes(role)) {
    return { ok: false, message: "That role cannot be assigned here." };
  }

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, message: "Staff member not found." };
  if (target.role === "SUPER_ADMIN" || !["ADMIN", "PRODUCT_MANAGER", "INVENTORY_MANAGER", "ORDER_MANAGER", "SUPPORT_EXECUTIVE"].includes(target.role)) {
    return { ok: false, message: "Only staff accounts can be changed here." };
  }

  await db.user.update({ where: { id: userId }, data: { role } });
  await audit({
    actorId: admin.id,
    action: "staff.role_change",
    entity: "user",
    entityId: userId,
    meta: { from: target.role, to: role },
  });
  revalidatePath("/admin/staff");
  return { ok: true, message: "Role updated." };
}

export async function setStaffStatus(userId: string, status: "ACTIVE" | "SUSPENDED"): Promise<ActionState> {
  const admin = await requireSuperAdmin();
  if (!admin) return { ok: false, message: "Only the super admin can manage staff." };
  if (userId === admin.id) return { ok: false, message: "You cannot suspend your own account." };

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, message: "Staff member not found." };
  if (target.role === "SUPER_ADMIN") return { ok: false, message: "The super admin account cannot be suspended." };

  await db.user.update({ where: { id: userId }, data: { status } });
  await audit({
    actorId: admin.id,
    action: status === "SUSPENDED" ? "staff.suspend" : "staff.activate",
    entity: "user",
    entityId: userId,
  });
  revalidatePath("/admin/staff");
  return { ok: true, message: status === "SUSPENDED" ? "Staff access suspended." : "Staff access restored." };
}
