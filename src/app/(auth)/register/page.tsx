import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;

  return (
    <div className="glass rounded-3xl p-8 shadow-lift">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Create your account</h1>
      <p className="mt-1.5 text-sm text-slate-500">
        Shop as an individual, or register your business for wholesale pricing.
      </p>
      <RegisterForm defaultTab={type === "business" ? "business" : "individual"} />
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="link-underline font-bold text-brand-700">
          Log in
        </Link>
      </p>
    </div>
  );
}
