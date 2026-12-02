"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PackagePlus } from "lucide-react";
import { adjustStock } from "@/lib/actions/admin-inventory";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function AdjustStockButton({
  inventoryId,
  productName,
  current,
}: {
  inventoryId: string;
  productName: string;
  current: number;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [delta, setDelta] = React.useState(0);
  const [note, setNote] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-navy-800 transition-all hover:border-brand-300 hover:text-brand-700"
      >
        <PackagePlus className="size-3.5" /> Adjust
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Adjust stock" description={productName} className="max-w-sm">
        <div className="space-y-4">
          <p className="rounded-xl bg-slate-50 px-4 py-2.5 text-sm">
            Current on hand: <b className="text-navy-900">{current}</b>
            {delta !== 0 && (
              <span className="ml-2 font-bold text-brand-700">
                → {current + delta}
              </span>
            )}
          </p>
          <div>
            <Label htmlFor="adj-delta">Adjustment (+ in / − out)</Label>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setDelta((d) => d - 1)}
                className="flex size-10 items-center justify-center rounded-xl border border-slate-200 font-bold text-slate-500 hover:border-brand-300">−</button>
              <Input
                id="adj-delta"
                type="number"
                value={delta}
                onChange={(e) => setDelta(Number(e.target.value) || 0)}
                className="text-center font-bold"
              />
              <button type="button" onClick={() => setDelta((d) => d + 1)}
                className="flex size-10 items-center justify-center rounded-xl border border-slate-200 font-bold text-slate-500 hover:border-brand-300">+</button>
            </div>
          </div>
          <div>
            <Label htmlFor="adj-note">Reason / note</Label>
            <Input
              id="adj-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Stock count correction, damage, return…"
            />
          </div>
          <Button
            variant="gradient"
            className="w-full"
            loading={pending}
            disabled={delta === 0}
            onClick={() =>
              startTransition(async () => {
                const res = await adjustStock({ inventoryId, delta, note });
                if (res.ok) {
                  toast.success(res.message);
                  setOpen(false);
                  setDelta(0);
                  setNote("");
                  router.refresh();
                } else {
                  toast.error(res.message);
                }
              })
            }
          >
            Apply adjustment
          </Button>
        </div>
      </Dialog>
    </>
  );
}
