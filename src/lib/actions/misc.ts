"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { contactSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/actions/auth";

export async function subscribeNewsletter(
  email: string
): Promise<{ ok: boolean; message: string }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`newsletter:${ip}`, LIMITS.contact).ok) {
    return { ok: false, message: "Too many requests. Try again later." };
  }

  const parsed = z.string().trim().toLowerCase().email().safeParse(email);
  if (!parsed.success) return { ok: false, message: "Enter a valid email address." };

  await db.newsletterSubscriber.upsert({
    where: { email: parsed.data },
    create: { email: parsed.data },
    update: {},
  });
  return { ok: true, message: "Subscribed! Welcome aboard." };
}

export async function submitContactForm(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`contact:${ip}`, LIMITS.contact).ok) {
    return { ok: false, message: "Too many messages sent. Please try again later." };
  }

  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors };
  }

  await db.contactMessage.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      subject: parsed.data.subject || null,
      message: parsed.data.message,
    },
  });
  return { ok: true, message: "Message received — our team will get back to you shortly." };
}
