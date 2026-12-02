import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { verifyEmailToken } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Verify email" };
export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const verified = token ? await verifyEmailToken(token) : false;

  return (
    <div className="glass rounded-3xl p-8 text-center shadow-lift">
      {verified ? (
        <>
          <span className="mx-auto flex size-16 animate-scale-in items-center justify-center rounded-full bg-emerald-100">
            <CheckCircle2 className="size-8 text-emerald-600" />
          </span>
          <h1 className="mt-5 text-xl font-extrabold text-navy-900">Email verified!</h1>
          <p className="mt-2 text-sm text-slate-500">
            Your email address has been confirmed. Happy shopping!
          </p>
          <Link
            href="/shop"
            className="btn-gradient mt-6 inline-flex h-11 items-center rounded-xl px-6 text-sm font-bold text-white"
          >
            Browse products
          </Link>
        </>
      ) : (
        <>
          <span className="mx-auto flex size-16 animate-scale-in items-center justify-center rounded-full bg-red-100">
            <XCircle className="size-8 text-red-500" />
          </span>
          <h1 className="mt-5 text-xl font-extrabold text-navy-900">Link invalid or expired</h1>
          <p className="mt-2 text-sm text-slate-500">
            This verification link is no longer valid. Log in to request a new one.
          </p>
          <Link
            href="/login"
            className="btn-gradient mt-6 inline-flex h-11 items-center rounded-xl px-6 text-sm font-bold text-white"
          >
            Go to login
          </Link>
        </>
      )}
    </div>
  );
}
