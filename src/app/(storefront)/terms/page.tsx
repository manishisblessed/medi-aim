import type { Metadata } from "next";
import { PolicyPage } from "@/components/storefront/policy-page";

export const metadata: Metadata = { title: "Terms & Conditions" };
export const dynamic = "force-dynamic";

const FALLBACK = `Welcome to All India Meditac. By using this platform you agree to these terms.

1. Eligibility
B2C purchases are open to individuals aged 18+. B2B wholesale accounts require valid business registration and GSTIN, and are activated after verification.

2. Products & compliance
Products are intended for professional/appropriate use. Regulated medical devices and pharmaceutical products are sold only where applicable licensing requirements are met. Prescription items require a valid prescription and may not be purchasable online.

3. Pricing & payment
All prices are in INR and inclusive of GST unless stated. Orders are confirmed only after payment verification (or COD confirmation). We may cancel orders affected by pricing errors or stock issues with a full refund.

4. B2B terms
Wholesale and negotiated prices are specific to the approved business account and may not be shared. Minimum order quantities apply.

5. Liability
Products are supplied against manufacturer warranties where applicable. Our liability is limited to the value of the order.

6. Governing law
These terms are governed by the laws of India; courts at New Delhi shall have exclusive jurisdiction.`;

export default function Page() {
  return <PolicyPage slug="terms" fallbackTitle="Terms & Conditions" fallbackContent={FALLBACK} />;
}
