"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { PackagePlus, Pencil, Plus, Search, Trash2, Truck } from "lucide-react";
import { saveSupplier, createPurchaseEntry } from "@/lib/actions/admin-inventory";
import type { ActionState } from "@/lib/actions/auth";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, FieldError, Textarea } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface SupplierRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  gstin: string | null;
  address: string | null;
  purchaseCount: number;
}

interface ProductOpt {
  id: string;
  name: string;
  sku: string;
}

export function SuppliersClient({
  suppliers,
  products,
  purchases,
}: {
  suppliers: SupplierRow[];
  products: ProductOpt[];
  purchases: { id: string; supplierName: string; invoiceNo: string | null; totalAmount: string; lines: number; date: string }[];
}) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<SupplierRow | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [purchasing, setPurchasing] = React.useState(false);

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {/* Suppliers */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-navy-900">Suppliers</h2>
          <div className="flex gap-2">
            <button
              onClick={() => setPurchasing(true)}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700 transition-all hover:shadow-soft"
            >
              <PackagePlus className="size-3.5" /> Purchase entry
            </button>
            <button
              onClick={() => setAdding(true)}
              className="btn-gradient flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-soft"
            >
              <Plus className="size-3.5" /> Supplier
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {suppliers.map((s) => (
            <div key={s.id} className="card-lift flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
              <div className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-teal-50">
                  <Truck className="size-4.5 text-brand-700" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-navy-900">{s.name}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {[s.phone, s.email, s.gstin ? `GSTIN ${s.gstin}` : null].filter(Boolean).join(" · ") || "No contact details"}
                  </p>
                  <Badge variant="outline" className="mt-2">{s.purchaseCount} purchase(s)</Badge>
                </div>
              </div>
              <button onClick={() => setEditing(s)} aria-label="Edit supplier"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700">
                <Pencil className="size-4" />
              </button>
            </div>
          ))}
          {suppliers.length === 0 && (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-400">
              No suppliers yet — add one to record purchases.
            </p>
          )}
        </div>
      </section>

      {/* Recent purchases */}
      <section>
        <h2 className="text-base font-extrabold text-navy-900">Recent purchase entries</h2>
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft">
          {purchases.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-400">No purchases recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {purchases.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <p className="text-sm font-bold text-navy-900">{p.supplierName}</p>
                    <p className="text-xs text-slate-400">
                      {p.date} · {p.lines} line(s){p.invoiceNo ? ` · Inv ${p.invoiceNo}` : ""}
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-navy-900">{p.totalAmount}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <Dialog
        open={adding || !!editing}
        onClose={() => { setAdding(false); setEditing(null); }}
        title={editing ? "Edit supplier" : "New supplier"}
        className="max-w-md"
      >
        <SupplierForm
          key={editing?.id ?? "new"}
          supplier={editing}
          onSaved={() => { setAdding(false); setEditing(null); router.refresh(); }}
        />
      </Dialog>

      <Dialog open={purchasing} onClose={() => setPurchasing(false)} title="Record purchase (stock-in)" className="max-w-2xl">
        <PurchaseForm suppliers={suppliers} products={products} onSaved={() => { setPurchasing(false); router.refresh(); }} />
      </Dialog>
    </div>
  );
}

function SupplierForm({ supplier, onSaved }: { supplier: SupplierRow | null; onSaved: () => void }) {
  const bound = saveSupplier.bind(null, supplier?.id ?? null);
  const [state, action, pending] = useActionState<ActionState, FormData>(bound, {});

  React.useEffect(() => {
    if (state.ok) { toast.success(state.message); onSaved(); }
    else if (state.message) toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="sup-name">Supplier name</Label>
        <Input id="sup-name" name="name" defaultValue={supplier?.name} required />
        <FieldError message={state.errors?.name} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="sup-phone">Phone</Label>
          <Input id="sup-phone" name="phone" defaultValue={supplier?.phone ?? ""} />
        </div>
        <div>
          <Label htmlFor="sup-email">Email</Label>
          <Input id="sup-email" name="email" type="email" defaultValue={supplier?.email ?? ""} />
          <FieldError message={state.errors?.email} />
        </div>
      </div>
      <div>
        <Label htmlFor="sup-gstin">GSTIN</Label>
        <Input id="sup-gstin" name="gstin" defaultValue={supplier?.gstin ?? ""} className="uppercase" />
      </div>
      <div>
        <Label htmlFor="sup-address">Address</Label>
        <Textarea id="sup-address" name="address" defaultValue={supplier?.address ?? ""} className="min-h-16" />
      </div>
      <Button type="submit" variant="gradient" className="w-full" loading={pending}>
        {supplier ? "Save changes" : "Add supplier"}
      </Button>
    </form>
  );
}

function PurchaseForm({
  suppliers,
  products,
  onSaved,
}: {
  suppliers: SupplierRow[];
  products: ProductOpt[];
  onSaved: () => void;
}) {
  const [supplierId, setSupplierId] = React.useState(suppliers[0]?.id ?? "");
  const [invoiceNo, setInvoiceNo] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [lines, setLines] = React.useState<{ product: ProductOpt; quantity: number; unitCostRupees: number }[]>([]);
  const [pending, startTransition] = React.useTransition();

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => !lines.some((l) => l.product.id === p.id) &&
        (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)))
      .slice(0, 5);
  }, [query, products, lines]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="pur-supplier">Supplier</Label>
          <Select id="pur-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            {suppliers.length === 0 && <option value="">Add a supplier first</option>}
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="pur-invoice">Supplier invoice no.</Label>
          <Input id="pur-invoice" value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="Optional" />
        </div>
      </div>

      <div className="relative">
        <Label htmlFor="pur-search">Add products</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input id="pur-search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or SKU…" className="pl-10" />
        </div>
        {results.length > 0 && (
          <div className="absolute inset-x-0 top-full z-20 mt-1 animate-scale-in overflow-hidden rounded-xl border border-slate-100 bg-white shadow-lift">
            {results.map((p) => (
              <button key={p.id} type="button"
                onClick={() => { setLines((prev) => [...prev, { product: p, quantity: 10, unitCostRupees: 0 }]); setQuery(""); }}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors hover:bg-brand-50">
                <span className="font-semibold text-navy-900">{p.name}</span>
                <span className="text-xs text-slate-400">SKU {p.sku}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {lines.length > 0 && (
        <div className="space-y-2">
          {lines.map((l, i) => (
            <div key={l.product.id} className="flex animate-fade-in items-center gap-2 rounded-xl border border-slate-100 p-2.5">
              <p className="min-w-0 flex-1 truncate text-xs font-bold text-navy-900">{l.product.name}</p>
              <Input type="number" min={1} value={l.quantity} aria-label="Quantity"
                onChange={(e) => setLines((prev) => prev.map((x, j) => j === i ? { ...x, quantity: Number(e.target.value) || 1 } : x))}
                className="h-9 w-20 text-right" />
              <span className="text-[11px] text-slate-400">qty</span>
              <Input type="number" min={0} step="0.01" value={l.unitCostRupees || ""} aria-label="Unit cost" placeholder="0.00"
                onChange={(e) => setLines((prev) => prev.map((x, j) => j === i ? { ...x, unitCostRupees: Number(e.target.value) || 0 } : x))}
                className="h-9 w-24 text-right" />
              <span className="text-[11px] text-slate-400">₹/unit</span>
              <button type="button" onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label="Remove line">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Button
        variant="gradient"
        className="w-full"
        loading={pending}
        disabled={lines.length === 0 || !supplierId}
        onClick={() =>
          startTransition(async () => {
            const res = await createPurchaseEntry({
              supplierId,
              invoiceNo,
              items: lines.map((l) => ({
                productId: l.product.id,
                quantity: l.quantity,
                unitCostRupees: l.unitCostRupees,
              })),
            });
            if (res.ok) { toast.success(res.message); onSaved(); }
            else toast.error(res.message);
          })
        }
      >
        Record purchase & add stock
      </Button>
    </div>
  );
}
