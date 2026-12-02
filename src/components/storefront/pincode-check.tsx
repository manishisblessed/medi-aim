"use client";

import * as React from "react";
import { MapPin, CheckCircle2, XCircle, Loader2 } from "lucide-react";

export function PincodeCheck() {
  const [pincode, setPincode] = React.useState("");
  const [result, setResult] = React.useState<null | { ok: boolean; message: string }>(null);
  const [loading, setLoading] = React.useState(false);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[1-9]\d{5}$/.test(pincode)) {
      setResult({ ok: false, message: "Enter a valid 6-digit pincode." });
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(`/api/shipping/serviceability?pincode=${pincode}`);
      const data = (await res.json()) as { serviceable: boolean; etd?: string };
      setResult(
        data.serviceable
          ? { ok: true, message: `Delivery available${data.etd ? ` · Est. ${data.etd}` : ""}` }
          : { ok: false, message: "Sorry, this pincode is not serviceable yet." }
      );
    } catch {
      setResult({ ok: false, message: "Could not check right now. Try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-navy-900">
        <MapPin className="size-4 text-brand-600" /> Check delivery availability
      </p>
      <form onSubmit={check} className="mt-3 flex gap-2">
        <input
          value={pincode}
          onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="Enter pincode"
          inputMode="numeric"
          className="h-10 w-full max-w-[160px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold outline-none transition-all focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
        />
        <button
          disabled={loading}
          className="rounded-xl bg-navy-900 px-4 text-sm font-bold text-white transition-all hover:bg-navy-800 active:scale-[0.98] disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : "Check"}
        </button>
      </form>
      {result && (
        <p
          className={`mt-2.5 flex animate-fade-in items-center gap-1.5 text-xs font-semibold ${
            result.ok ? "text-emerald-600" : "text-red-500"
          }`}
        >
          {result.ok ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
          {result.message}
        </p>
      )}
    </div>
  );
}
