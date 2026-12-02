import type { Metadata } from "next";
import { Mail, MapPin, Phone, Clock } from "lucide-react";
import { Reveal } from "@/components/motion";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = { title: "Contact Us" };

const channels = [
  { icon: Phone, title: "Sales & Support", lines: ["+91 — add your sales number", "Mon–Sat"] },
  { icon: Mail, title: "Email", lines: ["sales@allindiameditac.example", "Replies within 1 business day"] },
  { icon: MapPin, title: "Registered Office", lines: ["New Delhi, India"] },
  { icon: Clock, title: "Business Hours", lines: ["Mon–Sat · 9:30 AM – 6:30 PM IST"] },
];

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <Reveal>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">Get in touch</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-navy-900">Contact Us</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Product enquiries, bulk quotes, order help or partnership proposals — we&apos;d love to hear
          from you.
        </p>
        <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
      </Reveal>

      <div className="mt-10 grid gap-8 lg:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          {channels.map((c, i) => (
            <Reveal key={c.title} delay={i * 0.08}>
              <div className="card-lift flex gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-teal-50">
                  <c.icon className="size-5 text-brand-700" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-navy-900">{c.title}</p>
                  {c.lines.map((l) => (
                    <p key={l} className="mt-0.5 text-xs text-slate-500">{l}</p>
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={0.15}>
          <div className="rounded-3xl border border-slate-100 bg-white p-7 shadow-soft">
            <h2 className="text-lg font-extrabold text-navy-900">Send us a message</h2>
            <p className="mt-1 text-xs text-slate-400">We typically respond within one business day.</p>
            <div className="mt-5">
              <ContactForm />
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
