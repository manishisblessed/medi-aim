import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "./reset-form";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <div className="glass rounded-3xl p-8 text-center shadow-lift">
        <h1 className="text-xl font-extrabold text-navy-900">Invalid reset link</h1>
        <p className="mt-2 text-sm text-slate-500">
          This link is missing its token. Request a fresh one below.
        </p>
        <Link
          href="/forgot-password"
          className="btn-gradient mt-6 inline-flex h-11 items-center rounded-xl px-6 text-sm font-bold text-white"
        >
          Request new link
        </Link>
      </div>
    );
  }

  return (
    <div className="glass rounded-3xl p-8 shadow-lift">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Set a new password</h1>
      <p className="mt-1.5 text-sm text-slate-500">Choose a strong password for your account.</p>
      <ResetPasswordForm token={token} />
    </div>
  );
}
