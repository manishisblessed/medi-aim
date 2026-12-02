"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { Eye, Pencil, Trash2, Upload } from "lucide-react";
import { deleteProduct, importProductsCsv } from "@/lib/actions/admin-catalog";
import type { ActionState } from "@/lib/actions/auth";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function ProductRowActions({ productId, slug }: { productId: string; slug: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  return (
    <div className="flex items-center justify-end gap-1">
      <Link
        href={`/products/${slug}`}
        target="_blank"
        aria-label="View on store"
        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy-900"
      >
        <Eye className="size-4" />
      </Link>
      <Link
        href={`/admin/products/${productId}`}
        aria-label="Edit product"
        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700"
      >
        <Pencil className="size-4" />
      </Link>
      <button
        onClick={() => setConfirming(true)}
        aria-label="Delete product"
        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
      >
        <Trash2 className="size-4" />
      </button>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Delete this product?"
        description="Products with existing orders are deactivated instead of deleted."
        confirmLabel="Delete"
        destructive
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            const res = await deleteProduct(productId);
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            setConfirming(false);
            router.refresh();
          })
        }
      />
    </div>
  );
}

export function ImportCsvButton() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(importProductsCsv, {});

  React.useEffect(() => {
    if (state.ok) {
      toast.success(state.message, { duration: 8000 });
      setOpen(false);
      router.refresh();
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, router]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 shadow-xs transition-all hover:border-brand-300 hover:text-brand-700"
      >
        <Upload className="size-3.5" /> Import CSV
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Bulk import products" className="max-w-lg">
        <p className="text-xs leading-relaxed text-slate-500">
          CSV with headers:{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-brand-800">
            name, sku, category, brand, mrp, sellingPrice, wholesalePrice, gstRate, hsnCode, stock,
            minOrderQty, description, imageUrl
          </code>
          . Prices in rupees. Existing SKUs are updated; new ones are created as <b>DRAFT</b>.
        </p>
        <form action={action} className="mt-4 space-y-4">
          <input
            type="file"
            name="file"
            accept=".csv,text/csv"
            required
            className="block w-full cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-500 transition-colors file:mr-3 file:rounded-lg file:border-0 file:bg-brand-700 file:px-4 file:py-2 file:text-xs file:font-bold file:text-white hover:border-brand-300"
          />
          <Button type="submit" variant="gradient" className="w-full" loading={pending}>
            Import products
          </Button>
        </form>
      </Dialog>
    </>
  );
}
