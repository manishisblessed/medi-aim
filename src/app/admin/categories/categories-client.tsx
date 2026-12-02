"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import { saveCategory, deleteCategory } from "@/lib/actions/admin-catalog";
import type { ActionState } from "@/lib/actions/auth";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { Input, Label, Textarea, Select, FieldError, Checkbox } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/storefront/category-icon";

interface Cat {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  imageUrl: string | null;
  parentId: string | null;
  parentName: string | null;
  isActive: boolean;
  sortOrder: number;
  productCount: number;
  childCount: number;
}

const ICON_OPTIONS = [
  "stethoscope", "scissors", "heart-pulse", "building", "microscope",
  "syringe", "package", "cpu", "pill", "boxes",
];

export function CategoriesClient({ categories }: { categories: Cat[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<Cat | null>(null);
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
          <Plus className="size-3.5" /> New category
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((c, i) => (
          <div
            key={c.id}
            className="card-lift animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
            style={{ animationDelay: `${Math.min(i * 50, 400)}ms` }}
          >
            <div className="flex items-start justify-between">
              <span className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-teal-50">
                <CategoryIcon name={c.icon} className="size-5 text-brand-700" />
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setEditing(c)}
                  aria-label="Edit category"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  onClick={() => setDeleting(c.id)}
                  aria-label="Delete category"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
            <h3 className="mt-3 text-sm font-extrabold text-navy-900">{c.name}</h3>
            <p className="mt-0.5 text-[11px] text-slate-400">/{c.slug}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Badge variant={c.isActive ? "success" : "outline"}>
                {c.isActive ? "Active" : "Hidden"}
              </Badge>
              <Badge variant="outline">{c.productCount} products</Badge>
              {c.parentName && <Badge variant="teal">↳ {c.parentName}</Badge>}
            </div>
          </div>
        ))}
        {categories.length === 0 && (
          <div className="col-span-full flex flex-col items-center rounded-3xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
            <FolderTree className="size-10 text-slate-200" />
            <p className="mt-3 text-sm font-bold text-navy-900">No categories yet</p>
          </div>
        )}
      </div>

      <Dialog
        open={adding || !!editing}
        onClose={() => { setAdding(false); setEditing(null); }}
        title={editing ? "Edit category" : "New category"}
        className="max-w-lg"
      >
        <CategoryForm
          key={editing?.id ?? "new"}
          category={editing}
          allCategories={categories}
          onSaved={() => { setAdding(false); setEditing(null); router.refresh(); }}
        />
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this category?"
        description="Categories containing products cannot be deleted."
        confirmLabel="Delete"
        destructive
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!deleting) return;
            const res = await deleteCategory(deleting);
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

function CategoryForm({
  category,
  allCategories,
  onSaved,
}: {
  category: Cat | null;
  allCategories: Cat[];
  onSaved: () => void;
}) {
  const bound = saveCategory.bind(null, category?.id ?? null);
  const [state, action, pending] = useActionState<ActionState, FormData>(bound, {});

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
      <div>
        <Label htmlFor="cat-name">Name</Label>
        <Input id="cat-name" name="name" defaultValue={category?.name} required />
        <FieldError message={state.errors?.name} />
      </div>
      <div>
        <Label htmlFor="cat-desc">Description</Label>
        <Textarea id="cat-desc" name="description" defaultValue={category?.description ?? ""} className="min-h-20" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="cat-parent">Parent category</Label>
          <Select id="cat-parent" name="parentId" defaultValue={category?.parentId ?? ""}>
            <option value="">None (top level)</option>
            {allCategories
              .filter((c) => c.id !== category?.id && !c.parentId)
              .map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="cat-icon">Icon</Label>
          <Select id="cat-icon" name="icon" defaultValue={category?.icon ?? "stethoscope"}>
            {ICON_OPTIONS.map((i) => (
              <option key={i} value={i}>{i}</option>
            ))}
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 items-end gap-3">
        <div>
          <Label htmlFor="cat-sort">Sort order</Label>
          <Input id="cat-sort" name="sortOrder" type="number" defaultValue={category?.sortOrder ?? 0} />
        </div>
        <Checkbox name="isActive" value="true" defaultChecked={category?.isActive ?? true} label="Visible on storefront" />
      </div>
      <Button type="submit" variant="gradient" className="w-full" loading={pending}>
        {category ? "Save changes" : "Create category"}
      </Button>
    </form>
  );
}
