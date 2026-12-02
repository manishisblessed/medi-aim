import type { Metadata } from "next";
import { CheckCircle2, CircleOff, Database, KeyRound, Mail, Package, Truck } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { getSettings, SHIPPING_DEFAULTS } from "@/lib/settings";
import { PageHeader } from "@/components/admin/page-header";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Settings — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireStaff("settings");

  const s = await getSettings(["cod_enabled", "free_shipping_above", "flat_shipping"]);
  const codEnabled = s.cod_enabled ? s.cod_enabled === "true" : true;
  const freeRupees = Number.isFinite(Number(s.free_shipping_above))
    ? Number(s.free_shipping_above)
    : SHIPPING_DEFAULTS.freeShippingAbove / 100;
  const flatRupees = Number.isFinite(Number(s.flat_shipping))
    ? Number(s.flat_shipping)
    : SHIPPING_DEFAULTS.flatShipping / 100;

  // Deployment config health — presence only, values never leave the server.
  const integrations = [
    {
      name: "Database",
      icon: Database,
      ok: Boolean(process.env.DATABASE_URL),
      detail: "DATABASE_URL",
    },
    {
      name: "Auth secret",
      icon: KeyRound,
      ok: Boolean(process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 32),
      detail: "AUTH_SECRET (32+ chars)",
    },
    {
      name: "Razorpay",
      icon: Package,
      ok: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      detail: "RAZORPAY_KEY_ID · RAZORPAY_KEY_SECRET · RAZORPAY_WEBHOOK_SECRET",
      partial: Boolean(process.env.RAZORPAY_KEY_ID) && !process.env.RAZORPAY_WEBHOOK_SECRET,
    },
    {
      name: "Shiprocket",
      icon: Truck,
      ok: Boolean(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD),
      detail: "SHIPROCKET_EMAIL · SHIPROCKET_PASSWORD · SHIPROCKET_PICKUP_LOCATION",
    },
    {
      name: "Email (SMTP)",
      icon: Mail,
      ok: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
      detail: "SMTP_HOST · SMTP_PORT · SMTP_USER · SMTP_PASSWORD",
    },
  ];

  const gstin = process.env.STORE_GSTIN;
  const pickupPin = process.env.STORE_PICKUP_PINCODE;

  return (
    <div className="space-y-6">
      <PageHeader title="Store settings" description="Payment, shipping and deployment configuration" />

      <div className="grid gap-6 xl:grid-cols-5">
        <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft xl:col-span-3">
          <h2 className="text-sm font-extrabold text-navy-900">Checkout & shipping</h2>
          <p className="mt-1 text-xs text-slate-400">
            Changes apply to new carts immediately.
          </p>
          <div className="mt-5">
            <SettingsForm
              codEnabled={codEnabled}
              freeShippingAboveRupees={freeRupees}
              flatShippingRupees={flatRupees}
            />
          </div>
        </section>

        <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft xl:col-span-2">
          <h2 className="text-sm font-extrabold text-navy-900">Integrations</h2>
          <p className="mt-1 text-xs text-slate-400">
            Read from environment variables on the server. Secrets are never shown or stored in the database.
          </p>
          <div className="mt-4 space-y-3">
            {integrations.map((it) => (
              <div key={it.name} className="flex items-start gap-3 rounded-xl bg-slate-50/70 px-4 py-3">
                <span
                  className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${
                    it.ok ? "bg-emerald-100 text-emerald-600" : "bg-slate-200 text-slate-400"
                  }`}
                >
                  <it.icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
                    {it.name}
                    {it.ok ? (
                      <CheckCircle2 className="size-3.5 text-emerald-500" />
                    ) : (
                      <CircleOff className="size-3.5 text-slate-300" />
                    )}
                  </p>
                  <p className="text-[11px] text-slate-400">{it.detail}</p>
                  {"partial" in it && it.partial && (
                    <p className="mt-0.5 text-[11px] font-bold text-amber-600">
                      Webhook secret missing — payment webhooks will be rejected.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-dashed border-slate-100 pt-4 text-xs text-slate-500">
            <p>
              <b className="text-navy-900">Store GSTIN:</b>{" "}
              {gstin ? <span className="font-mono">{gstin}</span> : <span className="text-amber-600">STORE_GSTIN not set — invoices will omit the seller GSTIN</span>}
            </p>
            <p className="mt-1.5">
              <b className="text-navy-900">Pickup pincode:</b>{" "}
              {pickupPin ? <span className="font-mono">{pickupPin}</span> : <span className="text-amber-600">STORE_PICKUP_PINCODE not set — serviceability checks use 110001</span>}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
