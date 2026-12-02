import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string }>;
}) {
  const { next, reset } = await searchParams;

  return (
    <div className="glass rounded-3xl p-8 shadow-lift">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Welcome back</h1>
      <p className="mt-1.5 text-sm text-slate-500">
        Log in to your account to shop, track orders and manage your business.
      </p>
      {reset && (
        <p className="mt-4 animate-fade-in rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          Password updated — log in with your new password.
        </p>
      )}
      <LoginForm next={next} />
      <p className="mt-6 text-center text-sm text-slate-500">
        New here?{" "}
        <Link href="/register" className="link-underline font-bold text-brand-700">
          Create an account
        </Link>
      </p>
    </div>
  );
}
