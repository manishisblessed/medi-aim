"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { toggleWishlist } from "@/lib/actions/cart";

export function WishlistButton({
  productId,
  initial = false,
  className,
}: {
  productId: string;
  initial?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [saved, setSaved] = React.useState(initial);
  const [pending, startTransition] = React.useTransition();

  const handle = () => {
    startTransition(async () => {
      const res = await toggleWishlist(productId);
      if (res.ok) {
        setSaved((v) => !v);
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message ?? "Could not update wishlist");
      }
    });
  };

  return (
    <button
      onClick={handle}
      disabled={pending}
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      className={cn(
        "flex size-9 items-center justify-center rounded-full bg-white/90 shadow-soft backdrop-blur transition-all duration-300 hover:scale-110 active:scale-95",
        saved ? "text-rose-500" : "text-slate-400 hover:text-rose-500",
        className
      )}
    >
      <Heart className={cn("size-4.5 transition-all duration-300", saved && "scale-110 fill-rose-500")} />
    </button>
  );
}
