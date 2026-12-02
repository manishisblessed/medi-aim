"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, CheckCircle2, XCircle } from "lucide-react";
import { reviewB2BApplication } from "@/lib/actions/admin-customers";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function B2BReviewActions({
  profileId,
  status,
}: {
  profileId: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
}) {
  const router = useRouter();
  const [approveOpen, setApproveOpen] = React.useState(false);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [suspendOpen, setSuspendOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  const run = (decision: "APPROVED" | "REJECTED" | "SUSPENDED", close: () => void) =>
    startTransition(async () => {
      const res = await reviewB2BApplication(profileId, decision, reason.trim() || undefined);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
      close();
      setReason("");
      router.refresh();
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "APPROVED" && (
        <button
          onClick={() => setApproveOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-xs font-bold text-white shadow-soft transition-all hover:shadow-lift"
        >
          <CheckCircle2 className="size-3.5" /> Approve
        </button>
      )}
      {status !== "REJECTED" && (
        <button
          onClick={() => setRejectOpen(true)}
          className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-600 transition-all hover:shadow-soft"
        >
          <XCircle className="size-3.5" /> Reject
        </button>
      )}
      {status === "APPROVED" && (
        <button
          onClick={() => setSuspendOpen(true)}
          className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-700 transition-all hover:shadow-soft"
        >
          <Ban className="size-3.5" /> Suspend
        </button>
      )}

      <ConfirmDialog
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Approve this business?"
        description="The customer gets wholesale pricing, bulk slabs and RFQ access immediately. They will be notified by email."
        confirmLabel="Approve business"
        loading={pending}
        onConfirm={() => run("APPROVED", () => setApproveOpen(false))}
      />

      <Dialog open={rejectOpen} onClose={() => setRejectOpen(false)} title="Reject application" className="max-w-md">
        <div className="space-y-4">
          <div>
            <Label htmlFor="reject-reason">Reason (sent to the applicant)</Label>
            <Textarea
              id="reject-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. GSTIN could not be verified / documents unreadable…"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button variant="destructive" loading={pending} onClick={() => run("REJECTED", () => setRejectOpen(false))}>
              Reject application
            </Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={suspendOpen}
        onClose={() => setSuspendOpen(false)}
        title="Suspend this business account?"
        description="Wholesale pricing and RFQs are blocked until re-approved. The customer will be notified."
        confirmLabel="Suspend"
        destructive
        loading={pending}
        onConfirm={() => run("SUSPENDED", () => setSuspendOpen(false))}
      />
    </div>
  );
}
