import type { Metadata } from "next";
import { PolicyPage } from "@/components/storefront/policy-page";

export const metadata: Metadata = { title: "Shipping Policy" };
export const dynamic = "force-dynamic";

const FALLBACK = `We deliver across India through trusted courier partners.

1. Dispatch
In-stock orders are dispatched within 24–48 business hours of confirmation. Bulk/institutional orders may need additional processing time, which we communicate upfront.

2. Delivery time
Metro cities: 2–4 business days. Rest of India: 4–8 business days, subject to courier serviceability.

3. Shipping charges
Free shipping on orders above ₹2,000. A flat fee of ₹99 applies below that. Oversized equipment may attract freight charges quoted before dispatch.

4. Tracking
Every shipment carries an AWB number. Track from your account → My Orders, or on the courier's website.

5. Serviceability
Check your pincode on any product page. If your area is unserviceable, contact us — we will arrange an alternative where possible.`;

export default function Page() {
  return <PolicyPage slug="shipping-policy" fallbackTitle="Shipping Policy" fallbackContent={FALLBACK} />;
}
