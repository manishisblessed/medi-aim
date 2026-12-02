"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShoppingCart, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { addToCart } from "@/lib/actions/cart";

export function AddToCartButton({
  productId,
  variantId,
  quantity = 1,
  disabled,
  className,
  size = "sm",
}: {
  productId: string;
  variantId?: string | null;
  quantity?: number;
  disabled?: boolean;
  className?: string;
  size?: "sm" | "lg";
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [added, setAdded] = React.useState(false);

  const handle = () => {
    startTransition(async () => {
      const res = await addToCart(productId, quantity, variantId);
      if (res.ok) {
        setAdded(true);
        toast.success(res.message ?? "Added to cart");
        router.refresh();
        setTimeout(() => setAdded(false), 1800);
      } else {
        toast.error(res.message ?? "Could not add to cart");
      }
    });
  };

  return (
    <button
      onClick={handle}
      disabled={disabled || pending}
      className={cn(
        "group/btn relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl font-semibold text-white transition-all duration-300 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50",
        added ? "bg-emerald-600" : "btn-gradient",
        size === "sm" ? "h-9 px-4 text-xs" : "h-12 px-8 text-sm",
        className
      )}
    >
      {pending ? (
        <Loader2 className={cn("animate-spin", size === "sm" ? "size-3.5" : "size-4.5")} />
      ) : added ? (
        <>
          <Check className={cn("animate-scale-in", size === "sm" ? "size-3.5" : "size-4.5")} />
          Added
        </>
      ) : (
        <>
          <ShoppingCart
            className={cn(
              "transition-transform duration-300 group-hover/btn:-rotate-12",
              size === "sm" ? "size-3.5" : "size-4.5"
            )}
          />
          Add to Cart
        </>
      )}
    </button>
  );
}
