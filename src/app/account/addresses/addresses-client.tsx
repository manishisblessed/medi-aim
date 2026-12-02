"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { AddressForm, type AddressValues } from "@/components/storefront/address-form";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { deleteAddress } from "@/lib/actions/addresses";
import { Badge } from "@/components/ui/badge";

export function AddressesClient({ addresses }: { addresses: (AddressValues & { id: string })[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<AddressValues | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-navy-900">Saved addresses</h2>
        <button
          onClick={() => setAdding(true)}
          className="btn-gradient flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-soft"
        >
          <Plus className="size-3.5" /> Add address
        </button>
      </div>

      {addresses.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-3xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
          <MapPin className="size-10 text-slate-200" />
          <p className="mt-3 text-sm font-bold text-navy-900">No addresses saved yet</p>
          <p className="mt-1 text-xs text-slate-400">Add one to speed up checkout.</p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {addresses.map((a, idx) => (
            <div
              key={a.id}
              className="card-lift group animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
              style={{ animationDelay: `${idx * 60}ms` }}
            >
              <div className="flex items-start justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                  {a.label}
                </p>
                {a.isDefault && <Badge variant="gradient">Default</Badge>}
              </div>
              <p className="mt-2 text-sm font-bold text-navy-900">{a.fullName}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {a.line1}
                {a.line2 ? `, ${a.line2}` : ""}
                <br />
                {a.city}, {a.state} — {a.pincode}
              </p>
              <p className="mt-1.5 text-xs text-slate-400">📞 {a.phone}</p>
              <div className="mt-4 flex gap-2 border-t border-slate-50 pt-3">
                <button
                  onClick={() => setEditing(a)}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-50"
                >
                  <Pencil className="size-3.5" /> Edit
                </button>
                <button
                  onClick={() => setDeleting(a.id)}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-red-500 transition-colors hover:bg-red-50"
                >
                  <Trash2 className="size-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add address" className="max-w-xl">
        <AddressForm onSaved={() => setAdding(false)} />
      </Dialog>

      <Dialog
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Edit address"
        className="max-w-xl"
      >
        {editing && <AddressForm address={editing} onSaved={() => setEditing(null)} />}
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this address?"
        description="This cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!deleting) return;
            const res = await deleteAddress(deleting);
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            setDeleting(null);
            router.refresh();
          })
        }
      />
    </div>
  );
}
