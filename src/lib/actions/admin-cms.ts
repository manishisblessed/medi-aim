"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/auth/rbac";
import { audit } from "@/lib/audit";
import type { ActionState } from "@/lib/actions/auth";

async function requireCmsStaff() {
  const user = await getCurrentUser();
  if (!user || !canAccessArea(user.role, "cms")) return null;
  return user;
}

function revalidateStorefront() {
  revalidatePath("/");
  revalidatePath("/admin/cms");
}

// ── Banners ───────────────────────────────────────────────────
const bannerSchema = z.object({
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(200).optional().or(z.literal("")),
  imageUrl: z.string().trim().url().optional().or(z.literal("")),
  ctaLabel: z.string().trim().max(40).optional().or(z.literal("")),
  ctaHref: z.string().trim().max(200).optional().or(z.literal("")),
  badge: z.string().trim().max(40).optional().or(z.literal("")),
  gradient: z.string().trim().max(200).optional().or(z.literal("")),
  placement: z.enum(["home_hero", "home_strip", "category"]).default("home_hero"),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.coerce.boolean().default(false),
});

export async function saveBanner(
  bannerId: string | null,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const staff = await requireCmsStaff();
  if (!staff) return { ok: false, message: "Not authorized." };

  const parsed = bannerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  const data = {
    title: d.title,
    subtitle: d.subtitle || null,
    imageUrl: d.imageUrl || null,
    ctaLabel: d.ctaLabel || null,
    ctaHref: d.ctaHref || null,
    badge: d.badge || null,
    gradient: d.gradient || null,
    placement: d.placement,
    sortOrder: d.sortOrder,
    isActive: d.isActive,
  };

  if (bannerId) await db.banner.update({ where: { id: bannerId }, data });
  else await db.banner.create({ data });

  await audit({
    actorId: staff.id,
    action: bannerId ? "banner.update" : "banner.create",
    entity: "banner",
    entityId: bannerId,
    meta: { title: d.title },
  });
  revalidateStorefront();
  return { ok: true, message: bannerId ? "Banner updated." : "Banner created." };
}

export async function deleteBanner(bannerId: string): Promise<ActionState> {
  const staff = await requireCmsStaff();
  if (!staff) return { ok: false, message: "Not authorized." };
  await db.banner.delete({ where: { id: bannerId } });
  await audit({ actorId: staff.id, action: "banner.delete", entity: "banner", entityId: bannerId });
  revalidateStorefront();
  return { ok: true, message: "Banner deleted." };
}

// ── Testimonials ──────────────────────────────────────────────
const testimonialSchema = z.object({
  name: z.string().trim().min(2).max(80),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  content: z.string().trim().min(10).max(600),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  avatarUrl: z.string().trim().url().optional().or(z.literal("")),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.coerce.boolean().default(false),
});

export async function saveTestimonial(
  testimonialId: string | null,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const staff = await requireCmsStaff();
  if (!staff) return { ok: false, message: "Not authorized." };

  const parsed = testimonialSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  const data = {
    name: d.name,
    title: d.title || null,
    content: d.content,
    rating: d.rating,
    avatarUrl: d.avatarUrl || null,
    sortOrder: d.sortOrder,
    isActive: d.isActive,
  };

  if (testimonialId) await db.testimonial.update({ where: { id: testimonialId }, data });
  else await db.testimonial.create({ data });

  await audit({
    actorId: staff.id,
    action: testimonialId ? "testimonial.update" : "testimonial.create",
    entity: "testimonial",
    entityId: testimonialId,
    meta: { name: d.name },
  });
  revalidateStorefront();
  return { ok: true, message: testimonialId ? "Testimonial updated." : "Testimonial added." };
}

export async function deleteTestimonial(testimonialId: string): Promise<ActionState> {
  const staff = await requireCmsStaff();
  if (!staff) return { ok: false, message: "Not authorized." };
  await db.testimonial.delete({ where: { id: testimonialId } });
  await audit({ actorId: staff.id, action: "testimonial.delete", entity: "testimonial", entityId: testimonialId });
  revalidateStorefront();
  return { ok: true, message: "Testimonial deleted." };
}

// ── Static pages ──────────────────────────────────────────────
const PAGE_SLUGS = ["about", "privacy-policy", "terms", "refund-policy", "shipping-policy"] as const;

const staticPageSchema = z.object({
  slug: z.enum(PAGE_SLUGS),
  title: z.string().trim().min(2).max(120),
  content: z.string().trim().min(10).max(50000),
});

export async function saveStaticPage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await requireCmsStaff();
  if (!staff) return { ok: false, message: "Not authorized." };

  const parsed = staticPageSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  await db.staticPage.upsert({
    where: { slug: d.slug },
    create: { slug: d.slug, title: d.title, content: d.content },
    update: { title: d.title, content: d.content },
  });

  await audit({
    actorId: staff.id,
    action: "static_page.update",
    entity: "static_page",
    entityId: d.slug,
  });
  revalidatePath(`/${d.slug}`);
  revalidatePath("/admin/cms");
  return { ok: true, message: `Page "${d.title}" saved.` };
}
