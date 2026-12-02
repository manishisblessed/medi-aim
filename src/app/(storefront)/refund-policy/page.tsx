import type { Metadata } from "next";
import { PolicyPage } from "@/components/storefront/policy-page";

export const metadata: Metadata = { title: "Return & Refund Policy" };
export const dynamic = "force-dynamic";

const FALLBACK = `We want you to buy with confidence.

1. Returns
Unopened products in original packaging may be returned within 7 days of delivery. For hygiene and safety, opened consumables, disposables and sterile items cannot be returned unless defective.

2. Damaged or wrong items
Report transit damage or incorrect items within 48 hours of delivery with photos. We will arrange replacement or refund at no cost to you.

3. Refunds
Approved refunds are processed to the original payment method within 5–7 business days of the returned item passing quality checks. COD refunds are processed by bank transfer.

4. Cancellations
Orders can be cancelled from your account until they are packed. Prepaid cancellations are refunded in full.

5. Warranty claims
Equipment covered by manufacturer warranty is serviced per the manufacturer's terms; we will assist with coordination.`;

export default function Page() {
  return <PolicyPage slug="refund-policy" fallbackTitle="Return & Refund Policy" fallbackContent={FALLBACK} />;
}
