"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { BadgeCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { saveBrand, deleteBrand } from "@/lib/actions/admin-catalog";
import type { ActionState } from "@/lib/actions/auth";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { Input, Label, FieldError, Checkbox } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface BrandRow {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  isActive: boolean;
  featured: boolean;
  productCount: number;
}

export function BrandsClient({ brands }: { brands: BrandRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<BrandRow | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  return (
    <>
      <div className="flex justify-end">
        <button
          onClick={() => setAdding(true)}
          className="btn-gradient flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-soft"
        >
          <Plus className="size-3.5" /> New brand
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {brands.map((b, i) => (
          <div
            key={b.id}
            className="card-lift animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
            style={{ animationDelay: `${Math.min(i * 50, 400)}ms` }}
          >
            <div className="flex items-start justify-between">
              <span className="flex h-11 min-w-11 items-center justify-center rounded-xl bg-slate-50 px-2">
                {b.logoUrl ? (
                  <Image src={b.logoUrl} alt={b.name} width={60} height={32} className="max-h-8 w-auto object-contain" />
                ) : (
                  <BadgeCheck className="size-5 text-brand-600" />
                )}
              </span>
              <div className="flex gap-1">
                <button onClick={() => setEditing(b)} aria-label="Edit brand"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700">
                  <Pencil className="size-4" />
                </button>
                <button onClick={() => setDeleting(b.id)} aria-label="Delete brand"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500">
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
            <h3 className="mt-3 text-sm font-extrabold text-navy-900">{b.name}</h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Badge variant={b.isActive ? "success" : "outline"}>{b.isActive ? "Active" : "Hidden"}</Badge>
              {b.featured && <Badge variant="gradient">Featured</Badge>}
              <Badge variant="outline">{b.productCount} products</Badge>
            </div>
          </div>
        ))}
      </div>

      <Dialog
        open={adding || !!editing}
        onClose={() => { setAdding(false); setEditing(null); }}
        title={editing ? "Edit brand" : "New brand"}
        className="max-w-md"
      >
        <BrandForm
          key={editing?.id ?? "new"}
          brand={editing}
          onSaved={() => { setAdding(false); setEditing(null); router.refresh(); }}
        />
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this brand?"
        description="Products keep their listing but lose the brand link."
        confirmLabel="Delete"
        destructive
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!deleting) return;
            const res = await deleteBrand(deleting);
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

function BrandForm({ brand, onSaved }: { brand: BrandRow | null; onSaved: () => void }) {
  const bound = saveBrand.bind(null, brand?.id ?? null);
  const [state, action, pending] = useActionState<ActionState, FormData>(bound, {});

  React.useEffect(() => {
    if (state.ok) {
      toast.success(state.message);
      onSaved();
    } else if (state.message) toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="brand-name">Brand name</Label>
        <Input id="brand-name" name="name" defaultValue={brand?.name} required />
        <FieldError message={state.errors?.name} />
      </div>
      <div>
        <Label htmlFor="brand-logo">Logo URL (optional)</Label>
        <Input id="brand-logo" name="logoUrl" defaultValue={brand?.logoUrl ?? ""} placeholder="https://…" />
        <FieldError message={state.errors?.logoUrl} />
      </div>
      <div className="flex gap-6">
        <Checkbox name="isActive" value="true" defaultChecked={brand?.isActive ?? true} label="Active" />
        <Checkbox name="featured" value="true" defaultChecked={brand?.featured} label="Featured on homepage" />
      </div>
      <Button type="submit" variant="gradient" className="w-full" loading={pending}>
        {brand ? "Save changes" : "Create brand"}
      </Button>
    </form>
  );
}
