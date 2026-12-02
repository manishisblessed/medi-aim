"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { reviewSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/actions/auth";

export async function submitReview(
  productId: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in to write a review." };

  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };

  const product = await db.product.findUnique({
    where: { id: productId },
    select: { id: true, slug: true },
  });
  if (!product) return { ok: false, message: "Product not found." };

  const hasPurchased = await db.orderItem.findFirst({
    where: {
      productId,
      order: { userId: user.id, status: { in: ["DELIVERED", "CONFIRMED", "SHIPPED", "PROCESSING", "PACKED", "OUT_FOR_DELIVERY"] } },
    },
    select: { id: true },
  });

  await db.review.upsert({
    where: { userId_productId: { userId: user.id, productId } },
    create: {
      userId: user.id,
      productId,
      rating: parsed.data.rating,
      title: parsed.data.title || null,
      comment: parsed.data.comment || null,
      isVerifiedPurchase: !!hasPurchased,
      isApproved: false,
    },
    update: {
      rating: parsed.data.rating,
      title: parsed.data.title || null,
      comment: parsed.data.comment || null,
      isApproved: false,
    },
  });

  revalidatePath(`/products/${product.slug}`);
  return {
    ok: true,
    message: "Review submitted — it will appear after moderation. Thank you!",
  };
}
