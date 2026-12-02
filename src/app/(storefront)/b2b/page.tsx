import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgePercent,
  Building2,
  ClipboardList,
  FileCheck2,
  Landmark,
  PackageOpen,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { Reveal, Stagger, StaggerItem } from "@/components/motion";

export const metadata: Metadata = { title: "B2B Wholesale Portal" };
export const dynamic = "force-dynamic";

const benefits = [
  { icon: BadgePercent, title: "Wholesale Pricing", text: "Slab-based wholesale rates on the full catalogue, visible the moment you're approved." },
  { icon: ClipboardList, title: "Request for Quotation", text: "Send RFQs for bulk requirements and receive negotiated, account-specific prices." },
  { icon: FileCheck2, title: "GST Input Credit", text: "Compliant GST invoices with your GSTIN on every order — input credit ready." },
  { icon: PackageOpen, title: "Bulk Fulfilment", text: "Institutional packing, consolidated dispatches and priority stock allocation." },
  { icon: Landmark, title: "Negotiated Price Lists", text: "Your own price list for repeat SKUs, maintained by our sales desk." },
  { icon: ShieldCheck, title: "Verified Supply Chain", text: "Licensed sourcing with batch-level quality checks for regulated items." },
];

const steps = [
  { num: "01", title: "Register your business", text: "Company name, GSTIN and contact details — takes 2 minutes." },
  { num: "02", title: "Get verified", text: "Our team verifies your GSTIN and documents, usually within 1 business day." },
  { num: "03", title: "Buy at wholesale", text: "Wholesale prices unlock automatically. Send RFQs for anything bigger." },
];

export default async function B2BLandingPage() {
  const user = await getCurrentUser();
  const isB2B = user?.role === "B2B_CUSTOMER";

  return (
    <>
      {/* Hero */}
      <section className="bg-hero-mesh relative overflow-hidden">
        {/* orbs clipped in their own layer so they don't give this section hidden scroll room */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-32 top-10 size-96 animate-float rounded-full bg-brand-500/25 blur-3xl" />
          <div className="absolute -right-20 bottom-0 size-80 animate-float-slow rounded-full bg-accent-500/20 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-5xl px-4 py-20 text-center lg:py-28">
          <Reveal>
            <span className="glass-dark inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-accent-400">
              <Building2 className="size-3.5" /> For hospitals · clinics · pharmacies · distributors
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white lg:text-6xl">
              Procurement, minus the <span className="text-gradient-animated">phone calls</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 lg:text-lg">
              One verified account unlocks wholesale pricing, bulk slabs, negotiated rates, RFQs and
              GST-compliant billing across our entire healthcare catalogue.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {isB2B ? (
                <Link
                  href="/b2b/dashboard"
                  className="btn-gradient shine group inline-flex h-13 items-center gap-2 rounded-2xl px-8 text-base font-bold text-white shadow-glow"
                >
                  Open Business Dashboard
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/register?type=business"
                    className="btn-gradient shine group inline-flex h-13 items-center gap-2 rounded-2xl px-8 text-base font-bold text-white shadow-glow"
                  >
                    <UserCheck className="size-5" />
                    Register your business — free
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                  <Link
                    href="/login"
                    className="glass-dark inline-flex h-13 items-center rounded-2xl px-8 text-base font-bold text-white transition-all hover:bg-white/15"
                  >
                    Business login
                  </Link>
                </>
              )}
            </div>
          </Reveal>
        </div>
        <svg className="absolute bottom-0 left-0 w-full text-white" viewBox="0 0 1440 64" fill="currentColor" preserveAspectRatio="none" aria-hidden>
          <path d="M0,32 C360,72 720,0 1080,24 C1260,36 1380,48 1440,40 L1440,64 L0,64 Z" />
        </svg>
      </section>

      {/* Benefits */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">Why buy wholesale with us</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-navy-900">Built for institutional buying</h2>
          <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
        </Reveal>
        <Stagger className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {benefits.map((b) => (
            <StaggerItem key={b.title}>
              <div className="card-lift group h-full rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
                <span className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-teal-50 transition-all duration-300 group-hover:from-brand-600 group-hover:to-accent-500">
                  <b.icon className="size-5 text-brand-700 transition-colors duration-300 group-hover:text-white" />
                </span>
                <h3 className="mt-4 text-base font-extrabold text-navy-900">{b.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{b.text}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* Steps */}
      <section className="bg-section-soft">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <Reveal>
            <h2 className="text-center text-3xl font-extrabold tracking-tight text-navy-900">
              Approved in <span className="text-gradient">three steps</span>
            </h2>
          </Reveal>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <Reveal key={s.num} delay={i * 0.15}>
                <div className="relative rounded-2xl border border-slate-100 bg-white p-7 shadow-soft">
                  <span className="text-gradient text-4xl font-extrabold">{s.num}</span>
                  <h3 className="mt-3 text-base font-extrabold text-navy-900">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.text}</p>
                  {i < steps.length - 1 && (
                    <ArrowRight className="absolute -right-4 top-1/2 hidden size-6 -translate-y-1/2 text-brand-300 md:block" />
                  )}
                </div>
              </Reveal>
            ))}
          </div>
          {!isB2B && (
            <Reveal delay={0.3}>
              <div className="mt-10 text-center">
                <Link
                  href="/register?type=business"
                  className="btn-gradient shine group inline-flex h-12 items-center gap-2 rounded-xl px-8 text-sm font-bold text-white shadow-soft"
                >
                  Start registration
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </Reveal>
          )}
        </div>
      </section>
    </>
  );
}
