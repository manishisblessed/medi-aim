"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Search, Send, Trash2 } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { createQuotation } from "@/lib/actions/b2b";
import { Textarea, Label } from "@/components/ui/fields";

interface ProductOption {
  id: string;
  name: string;
  sku: string;
  basePrice: number;
  minQty: number;
}

interface Line {
  product: ProductOption;
  quantity: number;
  askedPrice?: number;
}

export function RfqForm({ products }: { products: ProductOption[] }) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [lines, setLines] = React.useState<Line[]>([]);
  const [message, setMessage] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          !lines.some((l) => l.product.id === p.id) &&
          (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [query, products, lines]);

  const addLine = (p: ProductOption) => {
    setLines((prev) => [...prev, { product: p, quantity: Math.max(p.minQty, 10) }]);
    setQuery("");
  };

  const submit = () => {
    if (lines.length === 0) {
      toast.error("Add at least one product to the RFQ.");
      return;
    }
    startTransition(async () => {
      const res = await createQuotation({
        message,
        items: lines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          askedPrice: l.askedPrice,
        })),
      });
      if (res.ok) {
        toast.success(res.message);
        router.push("/b2b/dashboard");
      } else {
        toast.error(res.message ?? "Could not submit the RFQ.");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Product search */}
      <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
        <Label htmlFor="rfq-search">Add products</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            id="rfq-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by product name or SKU…"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-11 pr-4 text-sm outline-none transition-all focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
          />
          {results.length > 0 && (
            <div className="absolute inset-x-0 top-full z-20 mt-2 animate-scale-in overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-lift">
              {results.map((p) => (
                <button
                  key={p.id}
                  onClick={() => addLine(p)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-brand-50"
                >
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{p.name}</p>
                    <p className="text-xs text-slate-400">SKU {p.sku} · MOQ {p.minQty}</p>
                  </div>
                  <span className="flex items-center gap-2 text-xs font-bold text-brand-700">
                    {formatINR(p.basePrice)} <Plus className="size-4" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Lines */}
        {lines.length > 0 && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wider text-slate-400">
                  <th className="pb-2.5 font-bold">Product</th>
                  <th className="pb-2.5 text-right font-bold">Listed price</th>
                  <th className="pb-2.5 text-right font-bold">Quantity</th>
                  <th className="pb-2.5 text-right font-bold">Target price/unit (₹, optional)</th>
                  <th className="pb-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {lines.map((l, idx) => (
                  <tr key={l.product.id} className="animate-fade-in">
                    <td className="py-3">
                      <p className="font-semibold text-navy-900">{l.product.name}</p>
                      <p className="text-xs text-slate-400">SKU {l.product.sku}</p>
                    </td>
                    <td className="py-3 text-right font-semibold text-slate-500">
                      {formatINR(l.product.basePrice)}
                    </td>
                    <td className="py-3 text-right">
                      <input
                        type="number"
                        min={l.product.minQty}
                        value={l.quantity}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, quantity: Math.max(Number(e.target.value) || 1, 1) } : x
                            )
                          )
                        }
                        className="h-9 w-24 rounded-lg border border-slate-200 px-2 text-right text-sm font-bold outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                      />
                    </td>
                    <td className="py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        placeholder="—"
                        value={l.askedPrice ?? ""}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, askedPrice: e.target.value ? Number(e.target.value) : undefined }
                                : x
                            )
                          )
                        }
                        className="h-9 w-28 rounded-lg border border-slate-200 px-2 text-right text-sm font-bold outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                      />
                    </td>
                    <td className="py-3 pl-2 text-right">
                      <button
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove line"
                        className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Message + submit */}
      <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
        <Label htmlFor="rfq-message">Message to our sales desk (optional)</Label>
        <Textarea
          id="rfq-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Delivery timelines, recurring requirement details, certifications needed…"
        />
        <button
          onClick={submit}
          disabled={pending || lines.length === 0}
          className="btn-gradient shine mt-5 inline-flex h-12 items-center gap-2 rounded-xl px-7 text-sm font-bold text-white shadow-soft disabled:opacity-50"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          Submit RFQ ({lines.length} item{lines.length === 1 ? "" : "s"})
        </button>
      </div>
    </div>
  );
}
