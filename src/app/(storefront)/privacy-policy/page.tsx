import type { Metadata } from "next";
import { PolicyPage } from "@/components/storefront/policy-page";

export const metadata: Metadata = { title: "Privacy Policy" };
export const dynamic = "force-dynamic";

const FALLBACK = `ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED ("we", "us") respects your privacy.

1. Information we collect
We collect account details (name, email, phone), business details for B2B accounts (GSTIN, licenses), delivery addresses, and order history. Payment card data is processed by our payment gateway and never stored on our servers.

2. How we use it
To process orders, issue GST invoices, arrange delivery, provide support, prevent fraud, and (with your consent) send product updates.

3. Sharing
We share data only with service providers needed to fulfil your order — payment gateways, courier partners and email providers — and when required by law.

4. Security
Data is encrypted in transit, passwords are stored hashed, and access is role-restricted and audit-logged.

5. Your rights
You may request correction or deletion of your personal data by contacting our support team.

This policy may be updated from time to time. Continued use of the platform constitutes acceptance of the revised policy.`;

export default function Page() {
  return <PolicyPage slug="privacy-policy" fallbackTitle="Privacy Policy" fallbackContent={FALLBACK} />;
}
