"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Power, TicketPercent, Trash2 } from "lucide-react";
import { saveCoupon, toggleCoupon, deleteCoupon } from "@/lib/actions/admin-coupons";
import type { ActionState } from "@/lib/actions/auth";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { Input, Label, Textarea, Select, FieldError, Checkbox } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface CouponRow {
  id: string;
  code: string;
  description: string | null;
  type: "PERCENT" | "FIXED";
  value: number; // percent or paise
  minOrderValue: number;
  maxDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number | null;
  b2bOnly: boolean;
  b2cOnly: boolean;
  isActive: boolean;
  expiresAt: string | null; // ISO
}

const inr = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

export function CouponsClient({ coupons }: { coupons: CouponRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<CouponRow | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [deleting, setDeleting] = React.useState<CouponRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  return (
    <>
      <div className="flex justify-end">
        <button
          onClick={() => setAdding(true)}
          className="btn-gradient flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-soft"
        >
          <Plus className="size-3.5" /> New coupon
        </button>
      </div>

      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">Code</th>
              <th className="px-5 py-3 font-bold">Discount</th>
              <th className="px-5 py-3 font-bold">Rules</th>
              <th className="px-5 py-3 text-right font-bold">Used</th>
              <th className="px-5 py-3 font-bold">Status</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {coupons.map((c) => {
              const expired = c.expiresAt ? new Date(c.expiresAt) < new Date() : false;
              return (
                <tr key={c.id} className="transition-colors hover:bg-brand-50/30">
                  <td className="px-5 py-3">
                    <p className="font-mono text-sm font-extrabold tracking-wide text-brand-700">{c.code}</p>
                    {c.description && <p className="text-[11px] text-slate-400">{c.description}</p>}
                  </td>
                  <td className="px-5 py-3 font-bold text-navy-900">
                    {c.type === "PERCENT" ? `${c.value}% off` : `${inr(c.value)} off`}
                    {c.type === "PERCENT" && c.maxDiscount != null && (
                      <span className="block text-[11px] font-normal text-slate-400">up to {inr(c.maxDiscount)}</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-500">
                    {c.minOrderValue > 0 && <p>Min order {inr(c.minOrderValue)}</p>}
                    {c.perUserLimit != null && <p>{c.perUserLimit}× per customer</p>}
                    {c.expiresAt && (
                      <p className={expired ? "font-bold text-red-500" : ""}>
                        {expired ? "Expired " : "Expires "}
                        {new Date(c.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                    )}
                    <div className="mt-1 flex gap-1">
                      {c.b2bOnly && <Badge variant="navy">B2B only</Badge>}
                      {c.b2cOnly && <Badge variant="teal">B2C only</Badge>}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right font-bold text-navy-900">
                    {c.usedCount}
                    {c.usageLimit != null && <span className="font-normal text-slate-400"> / {c.usageLimit}</span>}
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={c.isActive && !expired ? "success" : "outline"}>
                      {expired ? "Expired" : c.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() =>
                          startTransition(async () => {
                            const res = await toggleCoupon(c.id, !c.isActive);
                            if (res.ok) toast.success(res.message);
                            else toast.error(res.message);
                            router.refresh();
                          })
                        }
                        aria-label={c.isActive ? "Deactivate coupon" : "Activate coupon"}
                        title={c.isActive ? "Deactivate" : "Activate"}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-amber-50 hover:text-amber-600"
                      >
                        <Power className="size-4" />
                      </button>
                      <button
                        onClick={() => setEditing(c)}
                        aria-label="Edit coupon"
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        onClick={() => setDeleting(c)}
                        aria-label="Delete coupon"
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {coupons.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-14 text-center">
                  <TicketPercent className="mx-auto size-10 text-slate-200" />
                  <p className="mt-3 text-sm font-bold text-navy-900">No coupons yet</p>
                  <p className="mt-1 text-xs text-slate-400">Create a discount code for your customers.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog
        open={adding || !!editing}
        onClose={() => { setAdding(false); setEditing(null); }}
        title={editing ? `Edit ${editing.code}` : "New coupon"}
        className="max-w-lg"
      >
        <CouponForm
          key={editing?.id ?? "new"}
          coupon={editing}
          onSaved={() => { setAdding(false); setEditing(null); router.refresh(); }}
        />
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.code ?? "coupon"}?`}
        description={
          deleting && deleting.usedCount > 0
            ? "This coupon has been used on orders, so it will be deactivated instead of deleted to keep history intact."
            : "This permanently removes the coupon code."
        }
        confirmLabel="Delete"
        destructive
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!deleting) return;
            const res = await deleteCoupon(deleting.id);
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            setDeleting(null);
            router.refresh();
          })
        }
      />
    </>
  );
}

function CouponForm({ coupon, onSaved }: { coupon: CouponRow | null; onSaved: () => void }) {
  const bound = saveCoupon.bind(null, coupon?.id ?? null);
  const [state, action, pending] = useActionState<ActionState, FormData>(bound, {});
  const [type, setType] = React.useState<"PERCENT" | "FIXED">(coupon?.type ?? "PERCENT");
  const [active, setActive] = React.useState(coupon?.isActive ?? true);

  React.useEffect(() => {
    if (state.ok) {
      toast.success(state.message);
      onSaved();
    } else if (state.message) {
      toast.error(state.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="cp-code">Code</Label>
          <Input
            id="cp-code"
            name="code"
            defaultValue={coupon?.code}
            placeholder="WELCOME10"
            required
            className="font-mono uppercase"
          />
          <FieldError message={state.errors?.code} />
        </div>
        <div>
          <Label htmlFor="cp-type">Type</Label>
          <Select id="cp-type" name="type" value={type} onChange={(e) => setType(e.target.value as "PERCENT" | "FIXED")}>
            <option value="PERCENT">Percent off</option>
            <option value="FIXED">Fixed amount off</option>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="cp-desc">Description</Label>
        <Input id="cp-desc" name="description" defaultValue={coupon?.description ?? ""} placeholder="Shown in admin only" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="cp-value">{type === "PERCENT" ? "Discount (%)" : "Discount (₹)"}</Label>
          <Input
            id="cp-value"
            name="value"
            type="number"
            min={type === "PERCENT" ? "1" : "0.01"}
            max={type === "PERCENT" ? "100" : undefined}
            step={type === "PERCENT" ? "1" : "0.01"}
            defaultValue={coupon ? (coupon.type === "PERCENT" ? coupon.value : coupon.value / 100) : ""}
            required
          />
          <FieldError message={state.errors?.value} />
        </div>
        {type === "PERCENT" ? (
          <div>
            <Label htmlFor="cp-max">Max discount (₹, optional)</Label>
            <Input
              id="cp-max"
              name="maxDiscountRupees"
              type="number"
              min="1"
              step="0.01"
              defaultValue={coupon?.maxDiscount != null ? coupon.maxDiscount / 100 : ""}
            />
          </div>
        ) : (
          <input type="hidden" name="maxDiscountRupees" value="" />
        )}
        <div>
          <Label htmlFor="cp-min">Min order value (₹)</Label>
          <Input
            id="cp-min"
            name="minOrderValueRupees"
            type="number"
            min="0"
            step="0.01"
            defaultValue={coupon ? coupon.minOrderValue / 100 : 0}
          />
        </div>
        <div>
          <Label htmlFor="cp-expiry">Expires on (optional)</Label>
          <Input
            id="cp-expiry"
            name="expiresAt"
            type="date"
            defaultValue={coupon?.expiresAt ? coupon.expiresAt.slice(0, 10) : ""}
          />
        </div>
        <div>
          <Label htmlFor="cp-limit">Total usage limit (optional)</Label>
          <Input id="cp-limit" name="usageLimit" type="number" min="1" defaultValue={coupon?.usageLimit ?? ""} />
        </div>
        <div>
          <Label htmlFor="cp-peruser">Per-customer limit (optional)</Label>
          <Input id="cp-peruser" name="perUserLimit" type="number" min="1" defaultValue={coupon?.perUserLimit ?? ""} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 rounded-xl bg-slate-50 px-4 py-3">
        <Checkbox name="b2bOnly" value="true" defaultChecked={coupon?.b2bOnly ?? false} label="B2B customers only" />
        <Checkbox name="b2cOnly" value="true" defaultChecked={coupon?.b2cOnly ?? false} label="B2C customers only" />
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-navy-900">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="size-4 rounded border-slate-300 accent-[var(--color-brand-600)]"
          />
          Active
        </label>
        {/* empty string coerces to false; "true" to true — unchecked checkboxes are absent and would hit the schema default */}
        <input type="hidden" name="isActive" value={active ? "true" : ""} />
      </div>

      <Button type="submit" variant="gradient" className="w-full" loading={pending}>
        {coupon ? "Save changes" : "Create coupon"}
      </Button>
    </form>
  );
}
