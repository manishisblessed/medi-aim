import Link from "next/link";
import { Stethoscope, Mail, Phone, MapPin, ShieldCheck, Truck, BadgeCheck, Headset } from "lucide-react";
import { NewsletterForm } from "./newsletter-form";

const shopLinks = [
  { label: "Shop All Products", href: "/shop" },
  { label: "Surgical Instruments", href: "/categories/surgical-instruments" },
  { label: "Medical Equipment", href: "/categories/medical-equipment" },
  { label: "Diagnostic Equipment", href: "/categories/diagnostic-equipment" },
  { label: "Surgical Consumables", href: "/categories/surgical-consumables" },
];

const companyLinks = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "B2B Wholesale", href: "/b2b" },
  { label: "My Account", href: "/account" },
  { label: "Track Orders", href: "/account/orders" },
];

const policyLinks = [
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Return & Refund Policy", href: "/refund-policy" },
  { label: "Shipping Policy", href: "/shipping-policy" },
];

const trust = [
  { icon: ShieldCheck, title: "Quality Assured", text: "Sourced from licensed manufacturers" },
  { icon: Truck, title: "Pan-India Delivery", text: "Fast, tracked shipping nationwide" },
  { icon: BadgeCheck, title: "GST Invoicing", text: "Compliant invoices on every order" },
  { icon: Headset, title: "Expert Support", text: "Procurement help for institutions" },
];

export function Footer() {
  return (
    <footer className="mt-20">
      {/* Trust strip */}
      <div className="border-y border-slate-100 bg-section-soft">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 lg:grid-cols-4">
          {trust.map((t) => (
            <div key={t.title} className="group flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-soft transition-all duration-300 group-hover:shadow-lift group-hover:-translate-y-0.5">
                <t.icon className="size-5 text-brand-600" />
              </span>
              <div>
                <p className="text-sm font-bold text-navy-900">{t.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{t.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main footer */}
      <div className="bg-hero-mesh text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-14">
          <div className="grid gap-10 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <Link href="/" className="flex items-center gap-2.5">
                <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 text-white">
                  <Stethoscope className="size-5" />
                </span>
                <span className="text-lg font-extrabold tracking-tight text-white">
                  All India Meditac
                </span>
              </Link>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
                ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED — wholesale and retail supply of
                surgical instruments, medical &amp; hospital equipment, diagnostic devices and
                healthcare consumables across India.
              </p>
              <div className="mt-6 space-y-2.5 text-sm">
                <p className="flex items-center gap-2.5 text-slate-400">
                  <Phone className="size-4 text-accent-400" /> +91 — add your sales number
                </p>
                <p className="flex items-center gap-2.5 text-slate-400">
                  <Mail className="size-4 text-accent-400" /> sales@allindiameditac.example
                </p>
                <p className="flex items-center gap-2.5 text-slate-400">
                  <MapPin className="size-4 text-accent-400" /> New Delhi, India
                </p>
              </div>
            </div>

            <FooterColumn title="Shop" links={shopLinks} />
            <FooterColumn title="Company" links={companyLinks} />

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-white">Stay updated</h3>
              <p className="mt-3 text-sm text-slate-400">
                New arrivals, institutional offers and product updates.
              </p>
              <NewsletterForm />
              <h3 className="mt-8 text-sm font-bold uppercase tracking-wider text-white">Policies</h3>
              <ul className="mt-3 space-y-2">
                {policyLinks.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="link-underline text-sm text-slate-400 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>
              © {new Date().getFullYear()} ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED. All rights
              reserved.
            </p>
            <p>
              Medical devices &amp; pharmaceutical products are sold subject to applicable licensing
              and regulatory requirements.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div>
      <h3 className="text-sm font-bold uppercase tracking-wider text-white">{title}</h3>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="link-underline text-sm text-slate-400 transition-colors hover:text-white">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
