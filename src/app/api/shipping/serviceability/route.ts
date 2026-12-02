import { NextResponse } from "next/server";
import { getShippingProvider } from "@/lib/shipping/shiprocket";
import { ORIGIN_PINCODE } from "@/lib/shipping/provider";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`serviceability:${ip}`, { limit: 30, windowMs: 60_000 }).ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { searchParams } = new URL(req.url);
  const pincode = searchParams.get("pincode") ?? "";
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    return NextResponse.json({ serviceable: false, error: "Invalid pincode" }, { status: 400 });
  }

  const provider = getShippingProvider();
  if (!provider.isConfigured()) {
    // Provider not configured (dev / pre-launch): assume serviceable with standard ETA
    return NextResponse.json({ serviceable: true, etd: "3–7 business days" });
  }

  try {
    const result = await provider.checkServiceability(ORIGIN_PINCODE, pincode);
    return NextResponse.json({
      serviceable: result.serviceable,
      etd: result.etd ? `delivery by ${result.etd}` : undefined,
    });
  } catch (err) {
    console.error("[shipping] serviceability check failed:", err);
    return NextResponse.json({ serviceable: true, etd: "3–7 business days" });
  }
}
