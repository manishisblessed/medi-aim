import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Building2,
  Globe2,
  HeartHandshake,
  ShieldCheck,
  Target,
  Truck,
} from "lucide-react";
import { Reveal, Stagger, StaggerItem } from "@/components/motion";

export const metadata: Metadata = { title: "About Us" };

const values = [
  {
    icon: ShieldCheck,
    title: "Quality First",
    text: "Every product is sourced from licensed manufacturers and authorised channels, with compliance checks built into our catalogue.",
  },
  {
    icon: HeartHandshake,
    title: "Partner Mindset",
    text: "We work as a procurement partner for hospitals, clinics and pharmacies — not just a seller.",
  },
  {
    icon: Truck,
    title: "Reliable Fulfilment",
    text: "Tracked, insured, pan-India logistics with institutional-grade packing for sensitive equipment.",
  },
  {
    icon: Award,
    title: "Fair, Transparent Pricing",
    text: "Clear MRP, honest discounts, GST invoices on everything, and wholesale slabs that reward volume.",
  },
];

export default function AboutPage() {
  return (
    <>
      {/* Hero */}
      <section className="bg-hero-mesh relative overflow-hidden">
        {/* orbs clipped in their own layer so they don't give this section hidden scroll room */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-28 top-0 size-80 animate-float rounded-full bg-brand-500/20 blur-3xl" />
          <div className="absolute -right-20 bottom-0 size-72 animate-float-slow rounded-full bg-accent-500/20 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-4xl px-4 py-20 text-center">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-accent-400">
              About the company
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-white lg:text-5xl">
              Supplying India&apos;s healthcare,{" "}
              <span className="text-gradient-animated">one institution at a time</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300">
              ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED deals in buying, selling, distributing,
              importing and exporting surgical instruments, medical and hospital equipment,
              diagnostic devices, surgical consumables, disposables and allied healthcare products —
              serving both institutions and individuals through wholesale and retail channels.
            </p>
          </Reveal>
        </div>
      </section>

      {/* Mission strip */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Target,
              title: "Our Mission",
              text: "Make dependable medical supplies accessible to every Indian healthcare facility at honest prices.",
            },
            {
              icon: Globe2,
              title: "Our Reach",
              text: "Pan-India delivery network spanning metros to tier-3 towns, with import/export capability.",
            },
            {
              icon: Building2,
              title: "Who We Serve",
              text: "Hospitals, clinics, diagnostic centres, pharmacies, distributors — and health-conscious homes.",
            },
          ].map((item, i) => (
            <Reveal key={item.title} delay={i * 0.12}>
              <div className="card-lift gradient-border h-full rounded-2xl p-6">
                <span className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-accent-500 text-white shadow-soft">
                  <item.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-extrabold text-navy-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{item.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Values */}
      <section className="bg-section-soft">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">What drives us</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-navy-900">Our Values</h2>
            <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
          </Reveal>
          <Stagger className="mt-8 grid gap-5 sm:grid-cols-2">
            {values.map((v) => (
              <StaggerItem key={v.title}>
                <div className="card-lift group flex h-full gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 transition-all duration-300 group-hover:bg-gradient-to-br group-hover:from-brand-600 group-hover:to-accent-500">
                    <v.icon className="size-5 text-brand-700 transition-colors duration-300 group-hover:text-white" />
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-navy-900">{v.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{v.text}</p>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <Reveal>
          <div className="bg-hero-mesh relative overflow-hidden rounded-3xl px-8 py-14 text-center">
            {/* orb clipped in its own layer so it doesn't give this box hidden scroll room */}
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute -right-16 -top-16 size-64 animate-float rounded-full bg-accent-500/20 blur-3xl" />
            </div>
            <h2 className="relative text-3xl font-extrabold tracking-tight text-white">
              Ready to work with us?
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl text-sm text-slate-300">
              Open a wholesale account for your institution, or browse the full retail catalogue.
            </p>
            <div className="relative mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/b2b"
                className="btn-gradient group inline-flex h-12 items-center justify-center gap-2 rounded-xl px-7 text-sm font-bold text-white shadow-glow"
              >
                B2B Wholesale Portal
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/contact"
                className="glass-dark inline-flex h-12 items-center justify-center rounded-xl px-7 text-sm font-bold text-white transition-all hover:bg-white/15"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
