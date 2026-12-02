"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { respondToQuotation } from "@/lib/actions/admin-customers";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

interface QuoteLine {
  itemId: string;
  productName: string;
  sku: string;
  quantity: number;
  askedPrice: number | null; // paise
  quotedPrice: number | null; // paise
  listedPrice: number; // paise
}

export function QuoteResponseForm({
  quotationId,
  quoteNumber,
  lines,
  defaultNote,
}: {
  quotationId: string;
  quoteNumber: string;
  lines: QuoteLine[];
  defaultNote?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [prices, setPrices] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(
      lines.map((l) => [
        l.itemId,
        l.quotedPrice != null
          ? (l.quotedPrice / 100).toString()
          : l.askedPrice != null
            ? (l.askedPrice / 100).toString()
            : "",
      ])
    )
  );
  const [note, setNote] = React.useState(defaultNote ?? "");
  const [validDays, setValidDays] = React.useState("14");
  const [pending, startTransition] = React.useTransition();

  const total = lines.reduce((sum, l) => {
    const p = Number(prices[l.itemId]);
    return sum + (Number.isFinite(p) && p > 0 ? Math.round(p * 100) * l.quantity : 0);
  }, 0);
  const allFilled = lines.every((l) => Number(prices[l.itemId]) > 0);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2 text-xs font-bold text-white shadow-soft transition-all hover:shadow-lift"
      >
        <Send className="size-3.5" /> Send quote
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} title={`Quote ${quoteNumber}`} className="max-w-2xl">
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-bold">Product</th>
                  <th className="px-4 py-2.5 text-right font-bold">Qty</th>
                  <th className="px-4 py-2.5 text-right font-bold">Listed</th>
                  <th className="px-4 py-2.5 text-right font-bold">Asked</th>
                  <th className="px-4 py-2.5 text-right font-bold">Your price (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {lines.map((l) => (
                  <tr key={l.itemId}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-navy-900">{l.productName}</p>
                      <p className="text-[10px] text-slate-400">SKU {l.sku}</p>
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-navy-900">{l.quantity}</td>
                    <td className="px-4 py-2.5 text-right text-slate-500">
                      ₹{(l.listedPrice / 100).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-500">
                      {l.askedPrice != null ? `₹${(l.askedPrice / 100).toLocaleString("en-IN")}` : "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <Input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={prices[l.itemId] ?? ""}
                        onChange={(e) => setPrices((p) => ({ ...p, [l.itemId]: e.target.value }))}
                        className="ml-auto w-28 text-right"
                        aria-label={`Quoted price for ${l.productName}`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="quote-valid">Valid for (days)</Label>
              <Input
                id="quote-valid"
                type="number"
                min="1"
                max="90"
                value={validDays}
                onChange={(e) => setValidDays(e.target.value)}
              />
            </div>
            <div className="flex items-end justify-end rounded-xl bg-brand-50/60 px-4 py-2.5">
              <p className="text-sm text-slate-500">
                Quoted total:{" "}
                <span className="text-lg font-extrabold text-brand-700">
                  ₹{(total / 100).toLocaleString("en-IN")}
                </span>
              </p>
            </div>
          </div>

          <div>
            <Label htmlFor="quote-note">Note to customer (optional)</Label>
            <Textarea
              id="quote-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Prices include GST and delivery. Valid for the quantities requested."
            />
          </div>

          <Button
            variant="gradient"
            className="w-full"
            loading={pending}
            disabled={!allFilled}
            onClick={() =>
              startTransition(async () => {
                const res = await respondToQuotation({
                  quotationId,
                  items: lines.map((l) => ({ itemId: l.itemId, quotedPriceRupees: Number(prices[l.itemId]) })),
                  adminNote: note.trim() || undefined,
                  validDays: Number(validDays) || 14,
                });
                if (res.ok) {
                  toast.success(res.message);
                  setOpen(false);
                } else toast.error(res.message);
                router.refresh();
              })
            }
          >
            Send quotation to customer
          </Button>
        </div>
      </Dialog>
    </>
  );
}
