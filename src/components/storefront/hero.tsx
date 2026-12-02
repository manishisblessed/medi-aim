"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ShieldCheck,
  Truck,
  Building2,
  Syringe,
  Stethoscope,
  Microscope,
  HeartPulse,
  Activity,
} from "lucide-react";

const EASE = [0.22, 1, 0.36, 1] as const;

const stats = [
  { value: "5,000+", label: "Products listed" },
  { value: "800+", label: "Hospitals & clinics served" },
  { value: "28", label: "States delivered to" },
  { value: "99.2%", label: "On-time dispatch" },
];

const floatingIcons = [
  { icon: Syringe, className: "left-[6%] top-[18%]", delay: 0 },
  { icon: Microscope, className: "right-[10%] top-[12%]", delay: 1.2 },
  { icon: HeartPulse, className: "left-[12%] bottom-[22%]", delay: 0.6 },
  { icon: Activity, className: "right-[6%] bottom-[30%]", delay: 1.8 },
];

export function Hero() {
  const reduce = useReducedMotion();

  return (
    <section className="bg-hero-mesh relative overflow-hidden">
      {/* animated gradient orbs, clipped in this layer so they don't give the section hidden scroll room */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 size-96 animate-float rounded-full bg-brand-500/25 blur-3xl" />
        <div className="absolute -right-24 top-1/3 size-80 animate-float-slow rounded-full bg-accent-500/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 size-72 animate-float rounded-full bg-brand-400/15 blur-3xl [animation-delay:2s]" />
        {/* grid overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(186,230,253,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(186,230,253,0.05)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)]" />
      </div>

      {/* floating medical icons */}
      {!reduce &&
        floatingIcons.map(({ icon: Icon, className, delay }, i) => (
          <motion.div
            key={i}
            className={`pointer-events-none absolute hidden lg:block ${className}`}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.8 + delay * 0.3, duration: 0.6, ease: EASE }}
          >
            <motion.span
              animate={{ y: [0, -12, 0] }}
              transition={{ duration: 5 + delay, repeat: Infinity, ease: "easeInOut", delay }}
              className="glass-dark flex size-12 items-center justify-center rounded-2xl text-accent-400 shadow-glow"
            >
              <Icon className="size-5" />
            </motion.span>
          </motion.div>
        ))}

      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 lg:pb-28 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="glass-dark mx-auto inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-brand-100"
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-accent-400" />
            </span>
            Trusted healthcare supply partner since day one
          </motion.div>

          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
            className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl"
          >
            Surgical &amp; Medical Equipment,{" "}
            <span className="text-gradient-animated">Delivered with Precision</span>
          </motion.h1>

          <motion.p
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease: EASE }}
            className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg"
          >
            From surgical instruments to diagnostic systems — quality-assured healthcare products
            for hospitals, clinics, pharmacies and homes. Retail prices for individuals, wholesale
            rates for institutions.
          </motion.p>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3, ease: EASE }}
            className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <Link
              href="/shop"
              className="btn-gradient shine group inline-flex h-13 items-center gap-2 rounded-2xl px-8 text-base font-bold text-white shadow-glow"
            >
              <Stethoscope className="size-5" />
              Shop All Products
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link
              href="/b2b"
              className="glass-dark group inline-flex h-13 items-center gap-2 rounded-2xl px-8 text-base font-bold text-white transition-all duration-300 hover:bg-white/15"
            >
              <Building2 className="size-5 text-accent-400" />
              B2B Wholesale Portal
            </Link>
          </motion.div>

          <motion.div
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.55 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-400"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-accent-400" /> Licensed sellers only
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="size-4 text-accent-400" /> Pan-India tracked delivery
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-accent-400" /> Secure payments · GST invoices
            </span>
          </motion.div>
        </div>

        {/* stats band */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.5, ease: EASE }}
          className="glass-dark mx-auto mt-14 grid max-w-4xl grid-cols-2 divide-white/10 rounded-3xl p-2 sm:grid-cols-4 sm:divide-x"
        >
          {stats.map((s) => (
            <div key={s.label} className="group px-6 py-5 text-center transition-colors">
              <p className="text-2xl font-extrabold tracking-tight text-white transition-transform duration-300 group-hover:scale-105 sm:text-3xl">
                <span className="text-gradient-animated">{s.value}</span>
              </p>
              <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {s.label}
              </p>
            </div>
          ))}
        </motion.div>
      </div>

      {/* bottom wave divider */}
      <svg
        className="absolute bottom-0 left-0 w-full text-white"
        viewBox="0 0 1440 64"
        fill="currentColor"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path d="M0,32 C360,72 720,0 1080,24 C1260,36 1380,48 1440,40 L1440,64 L0,64 Z" />
      </svg>
    </section>
  );
}
