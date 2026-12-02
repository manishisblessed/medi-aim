"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown, ClipboardList, Loader2 } from "lucide-react";
import { cn, formatINR, formatDate } from "@/lib/utils";
import { acceptQuotation, declineQuotation } from "@/lib/actions/b2b";
import { QuotationStatusBadge } from "@/components/order-status-badge";
import { Select } from "@/components/ui/fields";
import type { QuotationStatus } from "@prisma/client";

interface QuoteItem {
  name: string;
  sku: string;
  quantity: number;
  quotedPrice: number | null;
}

interface Quote {
  id: string;
  quoteNumber: string;
  status: QuotationStatus;
  createdAt: string;
  quotedTotal: number | null;
  validUntil: string | null;
  adminNote: string | null;
  items: QuoteItem[];
}

export function QuoteList({
  quotes,
  addresses,
}: {
  quotes: Quote[];
  addresses: { id: string; label: string; city: string; pincode: string }[];
}) {
  const router = useRouter();
  const [openId, setOpenId] = React.useState<string | null>(quotes[0]?.id ?? null);
  const [addressId, setAddressId] = React.useState(addresses[0]?.id ?? "");
  const [pending, startTransition] = React.useTransition();

  if (quotes.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
        <ClipboardList className="size-10 text-slate-200" />
        <p className="mt-3 text-sm font-bold text-navy-900">No quotations yet</p>
        <p className="mt-1 text-xs text-slate-400">
          Send an RFQ for bulk requirements and negotiated pricing.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {quotes.map((q) => {
        const open = openId === q.id;
        return (
          <div key={q.id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft">
            <button
              onClick={() => setOpenId(open ? null : q.id)}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-brand-50/30"
            >
              <div>
                <p className="text-sm font-extrabold text-navy-900">{q.quoteNumber}</p>
                <p className="text-xs text-slate-400">
                  {formatDate(q.createdAt)} · {q.items.length} item(s)
                </p>
              </div>
              <div className="flex items-center gap-3">
                {q.quotedTotal !== null && (
                  <span className="text-sm font-extrabold text-brand-700">{formatINR(q.quotedTotal)}</span>
                )}
                <QuotationStatusBadge status={q.status} />
                <ChevronDown className={cn("size-4 text-slate-300 transition-transform duration-300", open && "rotate-180")} />
              </div>
            </button>

            <div
              className={cn(
                "grid transition-all duration-500 ease-out",
                open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              )}
            >
              <div className="overflow-hidden">
                <div className="border-t border-slate-100 px-5 py-4">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left uppercase tracking-wider text-slate-400">
                        <th className="pb-2 font-bold">Item</th>
                        <th className="pb-2 text-right font-bold">Qty</th>
                        <th className="pb-2 text-right font-bold">Quoted price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {q.items.map((i, idx) => (
                        <tr key={idx}>
                          <td className="py-2">
                            <p className="font-semibold text-navy-900">{i.name}</p>
                            <p className="text-slate-400">SKU {i.sku}</p>
                          </td>
                          <td className="py-2 text-right font-semibold">{i.quantity}</td>
                          <td className="py-2 text-right font-bold text-brand-700">
                            {i.quotedPrice !== null ? formatINR(i.quotedPrice) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {q.adminNote && (
                    <p className="mt-3 rounded-xl bg-brand-50 px-4 py-2.5 text-xs text-brand-900">
                      <b>Sales desk:</b> {q.adminNote}
                    </p>
                  )}
                  {q.validUntil && q.status === "QUOTED" && (
                    <p className="mt-2 text-[11px] font-semibold text-amber-600">
                      Valid until {formatDate(q.validUntil)}
                    </p>
                  )}

                  {q.status === "QUOTED" && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-dashed border-slate-100 pt-4">
                      <Select
                        value={addressId}
                        onChange={(e) => setAddressId(e.target.value)}
                        className="h-10 max-w-60 text-xs"
                        aria-label="Delivery address"
                      >
                        {addresses.length === 0 && <option value="">Add an address first</option>}
                        {addresses.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.label} — {a.city} {a.pincode}
                          </option>
                        ))}
                      </Select>
                      <button
                        disabled={pending || !addressId}
                        onClick={() =>
                          startTransition(async () => {
                            const res = await acceptQuotation(q.id, addressId);
                            if (res.ok && res.orderId) {
                              toast.success(res.message);
                              router.push(`/account/orders/${res.orderId}`);
                            } else {
                              toast.error(res.message);
                              router.refresh();
                            }
                          })
                        }
                        className="btn-gradient inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-bold text-white shadow-soft disabled:opacity-50"
                      >
                        {pending && <Loader2 className="size-3.5 animate-spin" />}
                        Accept & order
                      </button>
                      <button
                        disabled={pending}
                        onClick={() =>
                          startTransition(async () => {
                            const res = await declineQuotation(q.id);
                            if (res.ok) toast.success(res.message);
                            else toast.error(res.message);
                            router.refresh();
                          })
                        }
                        className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-500 transition-colors hover:bg-slate-50"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
