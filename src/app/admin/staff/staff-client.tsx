"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { Ban, CheckCircle2, Plus, ShieldCheck } from "lucide-react";
import { createStaff, setStaffRole, setStaffStatus } from "@/lib/actions/admin-staff";
import type { ActionState } from "@/lib/actions/auth";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { Input, Label, Select, FieldError } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface StaffRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  createdAt: string;
  isSelf: boolean;
}

const ROLE_OPTIONS = [
  { value: "ADMIN", label: "Admin (full access)" },
  { value: "PRODUCT_MANAGER", label: "Product manager" },
  { value: "INVENTORY_MANAGER", label: "Inventory manager" },
  { value: "ORDER_MANAGER", label: "Order manager" },
  { value: "SUPPORT_EXECUTIVE", label: "Support executive" },
];

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: "Super admin",
  ADMIN: "Admin",
  PRODUCT_MANAGER: "Product manager",
  INVENTORY_MANAGER: "Inventory manager",
  ORDER_MANAGER: "Order manager",
  SUPPORT_EXECUTIVE: "Support executive",
};

export function StaffClient({ staff }: { staff: StaffRow[] }) {
  const router = useRouter();
  const [adding, setAdding] = React.useState(false);
  const [suspending, setSuspending] = React.useState<StaffRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  return (
    <>
      <div className="flex justify-end">
        <button
          onClick={() => setAdding(true)}
          className="btn-gradient flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-soft"
        >
          <Plus className="size-3.5" /> New staff account
        </button>
      </div>

      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">Member</th>
              <th className="px-5 py-3 font-bold">Role</th>
              <th className="px-5 py-3 font-bold">Status</th>
              <th className="px-5 py-3 font-bold">Joined</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {staff.map((s) => (
              <tr key={s.id} className="transition-colors hover:bg-brand-50/30">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-brand-700 text-xs font-extrabold text-white">
                      {s.name.charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="font-bold text-navy-900">
                        {s.name}
                        {s.isSelf && <span className="ml-1.5 text-[10px] font-bold text-brand-600">(you)</span>}
                      </p>
                      <p className="text-[11px] text-slate-400">{s.email}{s.phone ? ` · ${s.phone}` : ""}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3">
                  {s.role === "SUPER_ADMIN" ? (
                    <Badge variant="gradient">
                      <ShieldCheck /> Super admin
                    </Badge>
                  ) : s.isSelf ? (
                    <Badge variant="navy">{ROLE_LABEL[s.role] ?? s.role}</Badge>
                  ) : (
                    <select
                      value={s.role}
                      onChange={(e) =>
                        startTransition(async () => {
                          const res = await setStaffRole(s.id, e.target.value as never);
                          if (res.ok) toast.success(res.message);
                          else toast.error(res.message);
                          router.refresh();
                        })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-navy-900 outline-none transition-colors focus:border-brand-400"
                      aria-label={`Role for ${s.name}`}
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </select>
                  )}
                </td>
                <td className="px-5 py-3">
                  <Badge variant={s.status === "ACTIVE" ? "success" : "destructive"}>{s.status}</Badge>
                </td>
                <td className="px-5 py-3 text-xs text-slate-400">
                  {new Date(s.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </td>
                <td className="px-5 py-3">
                  {s.role !== "SUPER_ADMIN" && !s.isSelf && (
                    <div className="flex justify-end">
                      <button
                        onClick={() => setSuspending(s)}
                        className={
                          s.status === "SUSPENDED"
                            ? "flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 transition-all hover:shadow-soft"
                            : "flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-bold text-red-600 transition-all hover:shadow-soft"
                        }
                      >
                        {s.status === "SUSPENDED" ? <CheckCircle2 className="size-3" /> : <Ban className="size-3" />}
                        {s.status === "SUSPENDED" ? "Restore" : "Suspend"}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {staff.length === 0 && (
              <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-400">No staff accounts.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={adding} onClose={() => setAdding(false)} title="New staff account" className="max-w-md">
        <StaffForm onSaved={() => { setAdding(false); router.refresh(); }} />
      </Dialog>

      <ConfirmDialog
        open={!!suspending}
        onClose={() => setSuspending(null)}
        title={
          suspending?.status === "SUSPENDED"
            ? `Restore access for ${suspending?.name}?`
            : `Suspend ${suspending?.name}?`
        }
        description={
          suspending?.status === "SUSPENDED"
            ? "They will be able to log in to the admin panel again."
            : "They will immediately lose access to the admin panel."
        }
        confirmLabel={suspending?.status === "SUSPENDED" ? "Restore" : "Suspend"}
        destructive={suspending?.status !== "SUSPENDED"}
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!suspending) return;
            const res = await setStaffStatus(
              suspending.id,
              suspending.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED"
            );
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            setSuspending(null);
            router.refresh();
          })
        }
      />
    </>
  );
}

function StaffForm({ onSaved }: { onSaved: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createStaff, {});

  React.useEffect(() => {
    if (state.ok) { toast.success(state.message); onSaved(); }
    else if (state.message) toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="st-name">Full name</Label>
        <Input id="st-name" name="name" required />
        <FieldError message={state.errors?.name} />
      </div>
      <div>
        <Label htmlFor="st-email">Email</Label>
        <Input id="st-email" name="email" type="email" required />
        <FieldError message={state.errors?.email} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="st-phone">Mobile (optional)</Label>
          <Input id="st-phone" name="phone" inputMode="numeric" maxLength={10} />
          <FieldError message={state.errors?.phone} />
        </div>
        <div>
          <Label htmlFor="st-role">Role</Label>
          <Select id="st-role" name="role" defaultValue="SUPPORT_EXECUTIVE">
            {ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </Select>
        </div>
      </div>
      <div>
        <Label htmlFor="st-password">Temporary password</Label>
        <Input id="st-password" name="password" type="password" autoComplete="new-password" required />
        <FieldError message={state.errors?.password} />
        <p className="mt-1 text-[11px] text-slate-400">
          At least 10 characters with upper and lower case letters and a digit. Share it with the staff member
          securely — they can change it from their account.
        </p>
      </div>
      <Button type="submit" variant="gradient" className="w-full" loading={pending}>
        Create account
      </Button>
    </form>
  );
}
