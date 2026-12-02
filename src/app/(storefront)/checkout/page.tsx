import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { computeCartTotals } from "@/lib/cart";
import { razorpayConfigured } from "@/lib/payments/razorpay";
import { CheckoutClient } from "./checkout-client";

export const metadata: Metadata = { title: "Checkout" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  const totals = await computeCartTotals();

  if (totals.lines.length === 0) redirect("/cart");

  const [addresses, codSetting] = await Promise.all([
    db.address.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
    db.setting.findUnique({ where: { key: "cod_enabled" } }),
  ]);

  const codEnabled = codSetting ? codSetting.value === "true" : true;

  return (
    <CheckoutClient
      addresses={addresses.map((a) => ({
        id: a.id,
        label: a.label,
        fullName: a.fullName,
        phone: a.phone,
        line1: a.line1,
        line2: a.line2,
        landmark: a.landmark,
        city: a.city,
        state: a.state,
        pincode: a.pincode,
        isDefault: a.isDefault,
      }))}
      totals={{
        itemCount: totals.itemCount,
        subtotalExTax: totals.subtotalExTax,
        tax: totals.tax,
        discount: totals.discount,
        shipping: totals.shipping,
        total: totals.total,
        couponCode: totals.couponCode,
        lines: totals.lines.map((l) => ({
          itemId: l.itemId,
          name: l.variantName ? `${l.name} (${l.variantName})` : l.name,
          quantity: l.quantity,
          lineTotal: l.lineTotal,
          imageUrl: l.imageUrl,
        })),
      }}
      codEnabled={codEnabled}
      onlineEnabled={razorpayConfigured()}
    />
  );
}
