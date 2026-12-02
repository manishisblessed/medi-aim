import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div className="glass rounded-3xl p-8 shadow-lift">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Reset your password</h1>
      <p className="mt-1.5 text-sm text-slate-500">
        Enter your account email and we&apos;ll send you a secure reset link.
      </p>
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-sm text-slate-500">
        Remembered it?{" "}
        <Link href="/login" className="link-underline font-bold text-brand-700">
          Back to login
        </Link>
      </p>
    </div>
  );
}
