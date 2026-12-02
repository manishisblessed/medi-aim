import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Strip anything that could carry credentials out of an error message. */
function sanitize(msg: string): string {
  return msg
    .replace(/postgres(ql)?:\/\/\S+/gi, "<connection-string>")
    .replace(/password[^\s,]*/gi, "<redacted>")
    .slice(0, 600);
}

function describeUrl(raw: string | undefined) {
  if (!raw) return { present: false };
  try {
    const u = new URL(raw);
    return {
      present: true,
      parses: true,
      host: u.hostname,
      port: u.port || "5432",
      hasPassword: u.password.length > 0,
      pgbouncer: u.searchParams.get("pgbouncer") === "true",
    };
  } catch {
    return { present: true, parses: false, hint: "Not a valid URL — special characters in the password must be percent-encoded (@ → %40)" };
  }
}

/**
 * Deployment health check: env presence (never values) + database reachability.
 * Safe to expose publicly; useful for diagnosing hosting configuration.
 */
export async function GET() {
  const env = {
    DATABASE_URL: describeUrl(process.env.DATABASE_URL),
    DIRECT_URL: describeUrl(process.env.DIRECT_URL),
    AUTH_SECRET: Boolean(process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16),
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? null,
    RAZORPAY_KEY_ID: Boolean(process.env.RAZORPAY_KEY_ID),
    RAZORPAY_KEY_SECRET: Boolean(process.env.RAZORPAY_KEY_SECRET),
    RAZORPAY_WEBHOOK_SECRET: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
  };

  let database: Record<string, unknown>;
  const started = Date.now();
  try {
    const products = await db.product.count();
    database = { ok: true, products, latencyMs: Date.now() - started };
  } catch (err) {
    const e = err as { code?: string; name?: string; message?: string };
    database = {
      ok: false,
      name: e.name,
      code: e.code ?? null,
      message: sanitize(e.message ?? String(err)),
    };
  }

  const ok = database.ok === true && env.AUTH_SECRET;
  return NextResponse.json(
    {
      ok,
      runtime: { node: process.version, platform: process.platform, arch: process.arch },
      env,
      database,
    },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
