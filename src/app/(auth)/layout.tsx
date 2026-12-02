import Link from "next/link";
import { Stethoscope, ArrowLeft } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-section-soft relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10">
      {/* ambient gradient orbs */}
      <div className="pointer-events-none absolute -left-40 -top-40 size-125 animate-float rounded-full bg-brand-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 size-125 animate-float-slow rounded-full bg-teal-100/50 blur-3xl" />

      <Link
        href="/"
        className="group absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 transition-colors hover:bg-white hover:text-brand-700"
      >
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
        Back to store
      </Link>

      <Link href="/" className="relative mb-8 flex items-center gap-2.5">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-700 via-brand-600 to-accent-500 text-white shadow-glow">
          <Stethoscope className="size-5.5" />
        </span>
        <span className="text-xl font-extrabold tracking-tight text-navy-900">
          All India <span className="text-gradient">Meditac</span>
        </span>
      </Link>

      <div className="relative w-full max-w-md animate-fade-up">{children}</div>

      <p className="relative mt-8 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} All India Meditac Enterprises Pvt. Ltd. ·{" "}
        <Link href="/privacy-policy" className="hover:text-brand-700">Privacy</Link> ·{" "}
        <Link href="/terms" className="hover:text-brand-700">Terms</Link>
      </p>
    </div>
  );
}
