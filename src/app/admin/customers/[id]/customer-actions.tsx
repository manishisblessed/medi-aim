"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, CheckCircle2, Plus, Search, Trash2 } from "lucide-react";
import {
  setCustomerStatus,
  setNegotiatedPrice,
  removeNegotiatedPrice,
} from "@/lib/actions/admin-customers";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function SuspendToggle({ userId, suspended }: { userId: string; suspended: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={
          suspended
            ? "flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700 transition-all hover:shadow-soft"
            : "flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-600 transition-all hover:shadow-soft"
        }
      >
        {suspended ? <CheckCircle2 className="size-3.5" /> : <Ban className="size-3.5" />}
        {suspended ? "Reactivate account" : "Suspend account"}
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={suspended ? "Reactivate this account?" : "Suspend this account?"}
        description={
          suspended
            ? "The customer will be able to log in and order again."
            : "The customer will be logged out and blocked from ordering."
        }
        confirmLabel={suspended ? "Reactivate" : "Suspend"}
        destructive={!suspended}
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            const res = await setCustomerStatus(userId, suspended ? "ACTIVE" : "SUSPENDED");
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            setOpen(false);
            router.refresh();
          })
        }
      />
    </>
  );
}

interface ProductOpt {
  id: string;
  name: string;
  sku: string;
  sellingPrice: number;
}

export function NegotiatedPriceEditor({
  userId,
  products,
  existing,
}: {
  userId: string;
  products: ProductOpt[];
  existing: { productId: string; productName: string; sku: string; price: number; minQty: number }[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState<ProductOpt | null>(null);
  const [price, setPrice] = React.useState("");
  const [minQty, setMinQty] = React.useState("1");
  const [pending, startTransition] = React.useTransition();

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .slice(0, 5);
  }, [query, products]);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-navy-900">Negotiated price list</h3>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-1 rounded-lg border border-dashed border-brand-300 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-50"
        >
          <Plus className="size-3.5" /> Add price
        </button>
      </div>

      {existing.length === 0 ? (
        <p className="mt-3 rounded-xl bg-slate-50 px-4 py-5 text-center text-xs text-slate-400">
          No customer-specific prices yet.
        </p>
      ) : (
        <div className="mt-3 divide-y divide-slate-50 rounded-xl border border-slate-100">
          {existing.map((e) => (
            <div key={e.productId} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate font-semibold text-navy-900">{e.productName}</p>
                <p className="text-[11px] text-slate-400">SKU {e.sku} · min {e.minQty}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-brand-700">₹{(e.price / 100).toLocaleString("en-IN")}</span>
                <button
                  onClick={() =>
                    startTransition(async () => {
                      const res = await removeNegotiatedPrice(userId, e.productId);
                      if (res.ok) toast.success(res.message);
                      router.refresh();
                    })
                  }
                  aria-label="Remove negotiated price"
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Set negotiated price" className="max-w-md">
        <div className="space-y-4">
          <div className="relative">
            <Label>Product</Label>
            {selected ? (
              <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5">
                <div>
                  <p className="text-sm font-bold text-navy-900">{selected.name}</p>
                  <p className="text-[11px] text-slate-500">
                    SKU {selected.sku} · listed ₹{(selected.sellingPrice / 100).toLocaleString("en-IN")}
                  </p>
                </div>
                <button onClick={() => setSelected(null)} className="text-xs font-bold text-brand-700 hover:underline">
                  Change
                </button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                  <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search product…" className="pl-10" />
                </div>
                {results.length > 0 && (
                  <div className="absolute inset-x-0 top-full z-20 mt-1 animate-scale-in overflow-hidden rounded-xl border border-slate-100 bg-white shadow-lift">
                    {results.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => { setSelected(p); setQuery(""); }}
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-brand-50"
                      >
                        <span className="font-semibold text-navy-900">{p.name}</span>
                        <span className="text-xs text-slate-400">₹{(p.sellingPrice / 100).toLocaleString("en-IN")}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="neg-price">Negotiated price (₹/unit)</Label>
              <Input id="neg-price" type="number" min="0.01" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="neg-minqty">Min quantity</Label>
              <Input id="neg-minqty" type="number" min="1" value={minQty} onChange={(e) => setMinQty(e.target.value)} />
            </div>
          </div>
          <Button
            variant="gradient"
            className="w-full"
            loading={pending}
            disabled={!selected || !price}
            onClick={() =>
              startTransition(async () => {
                if (!selected) return;
                const res = await setNegotiatedPrice({
                  userId,
                  productId: selected.id,
                  priceRupees: Number(price),
                  minQty: Number(minQty) || 1,
                });
                if (res.ok) {
                  toast.success(res.message);
                  setOpen(false);
                  setSelected(null);
                  setPrice("");
                } else toast.error(res.message);
                router.refresh();
              })
            }
          >
            Save negotiated price
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
