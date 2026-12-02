"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Minus, Plus, Trash2, Loader2, TicketPercent, X } from "lucide-react";
import { updateCartItemQty, removeCartItem, applyCoupon, removeCoupon } from "@/lib/actions/cart";

export function CartQtyStepper({
  itemId,
  quantity,
  minQty,
  max,
}: {
  itemId: string;
  quantity: number;
  minQty: number;
  max: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  const update = (qty: number) => {
    startTransition(async () => {
      const res = await updateCartItemQty(itemId, qty);
      if (!res.ok) toast.error(res.message);
      router.refresh();
    });
  };

  return (
    <div className="flex items-center rounded-xl border border-slate-200 bg-white shadow-xs">
      <button
        onClick={() => update(quantity - 1)}
        disabled={pending}
        aria-label="Decrease quantity"
        className="flex size-9 items-center justify-center rounded-l-xl text-slate-500 transition-colors hover:bg-slate-50 hover:text-brand-700 disabled:opacity-40"
      >
        {quantity <= minQty ? <Trash2 className="size-3.5" /> : <Minus className="size-3.5" />}
      </button>
      <span className="flex h-9 w-12 items-center justify-center border-x border-slate-200 text-sm font-bold text-navy-900">
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : quantity}
      </span>
      <button
        onClick={() => update(quantity + 1)}
        disabled={pending || quantity >= max}
        aria-label="Increase quantity"
        className="flex size-9 items-center justify-center rounded-r-xl text-slate-500 transition-colors hover:bg-slate-50 hover:text-brand-700 disabled:opacity-40"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

export function RemoveCartItem({ itemId }: { itemId: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  return (
    <button
      onClick={() =>
        startTransition(async () => {
          await removeCartItem(itemId);
          toast.success("Removed from cart");
          router.refresh();
        })
      }
      disabled={pending}
      aria-label="Remove item"
      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-40"
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
    </button>
  );
}

export function CouponForm({ appliedCode }: { appliedCode: string | null }) {
  const router = useRouter();
  const [code, setCode] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  if (appliedCode) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
        <p className="flex items-center gap-2 text-sm font-bold text-emerald-700">
          <TicketPercent className="size-4" /> {appliedCode} applied
        </p>
        <button
          onClick={() =>
            startTransition(async () => {
              await removeCoupon();
              router.refresh();
            })
          }
          disabled={pending}
          aria-label="Remove coupon"
          className="rounded-lg p-1 text-emerald-600 transition-colors hover:bg-emerald-100"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!code.trim()) return;
        startTransition(async () => {
          const res = await applyCoupon(code);
          if (res.ok) {
            toast.success(res.message);
            setCode("");
          } else {
            toast.error(res.message);
          }
          router.refresh();
        });
      }}
      className="flex gap-2"
    >
      <div className="relative flex-1">
        <TicketPercent className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Coupon code"
          className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm font-semibold uppercase outline-none transition-all focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
        />
      </div>
      <button
        disabled={pending || !code.trim()}
        className="rounded-xl bg-navy-900 px-4 text-sm font-bold text-white transition-all hover:bg-navy-800 active:scale-[0.98] disabled:opacity-40"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : "Apply"}
      </button>
    </form>
  );
}
