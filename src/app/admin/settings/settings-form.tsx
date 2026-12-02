"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { saveStoreSettings } from "@/lib/actions/admin-settings";
import type { ActionState } from "@/lib/actions/auth";
import { Input, Label, FieldError } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function SettingsForm({
  codEnabled,
  freeShippingAboveRupees,
  flatShippingRupees,
}: {
  codEnabled: boolean;
  freeShippingAboveRupees: number;
  flatShippingRupees: number;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionState, FormData>(saveStoreSettings, {});
  const [cod, setCod] = React.useState(codEnabled);

  React.useEffect(() => {
    if (state.ok) {
      toast.success(state.message);
      router.refresh();
    } else if (state.message) {
      toast.error(state.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="space-y-5">
      <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/60 px-5 py-4">
        <div>
          <p className="text-sm font-extrabold text-navy-900">Cash on Delivery</p>
          <p className="mt-0.5 text-xs text-slate-500">
            When off, customers can only pay online at checkout.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={cod}
          onClick={() => setCod((v) => !v)}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300 ${
            cod ? "bg-gradient-to-r from-brand-600 to-accent-500" : "bg-slate-200"
          }`}
        >
          <span
            className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all duration-300 ${
              cod ? "left-6" : "left-1"
            }`}
          />
        </button>
        <input type="hidden" name="codEnabled" value={cod ? "true" : ""} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="set-free">Free shipping above (₹)</Label>
          <Input
            id="set-free"
            name="freeShippingAboveRupees"
            type="number"
            min="0"
            step="1"
            defaultValue={freeShippingAboveRupees}
            required
          />
          <FieldError message={state.errors?.freeShippingAboveRupees} />
          <p className="mt-1 text-[11px] text-slate-400">Orders at or above this value ship free. Set 0 for always-free shipping.</p>
        </div>
        <div>
          <Label htmlFor="set-flat">Flat shipping charge (₹)</Label>
          <Input
            id="set-flat"
            name="flatShippingRupees"
            type="number"
            min="0"
            step="1"
            defaultValue={flatShippingRupees}
            required
          />
          <FieldError message={state.errors?.flatShippingRupees} />
          <p className="mt-1 text-[11px] text-slate-400">Charged on orders below the free-shipping threshold.</p>
        </div>
      </div>

      <Button type="submit" variant="gradient" loading={pending}>
        Save settings
      </Button>
    </form>
  );
}
