"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { IndianRupee, Loader2, Rocket, Truck } from "lucide-react";
import {
  updateOrderStatus,
  createManualShipment,
  createShiprocketShipment,
  createRefund,
  saveAdminNote,
} from "@/lib/actions/admin-orders";
import type { ActionState } from "@/lib/actions/auth";
import type { OrderStatus } from "@prisma/client";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea, FieldError } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function StatusChanger({
  orderId,
  current,
  allowed,
}: {
  orderId: string;
  current: OrderStatus;
  allowed: OrderStatus[];
}) {
  const router = useRouter();
  const [next, setNext] = React.useState<string>("");
  const [note, setNote] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  if (allowed.length === 0) {
    return <p className="text-xs text-slate-400">No further transitions from {current.replaceAll("_", " ")}.</p>;
  }

  return (
    <div className="space-y-3">
      <Select value={next} onChange={(e) => setNext(e.target.value)} aria-label="Next status">
        <option value="">Move order to…</option>
        {allowed.map((s) => (
          <option key={s} value={s}>{s.replaceAll("_", " ")}</option>
        ))}
      </Select>
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional, visible in history)" />
      <Button
        variant="gradient"
        className="w-full"
        disabled={!next}
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await updateOrderStatus(orderId, next as OrderStatus, note);
            if (res.ok) {
              toast.success(res.message);
              setNext("");
              setNote("");
            } else toast.error(res.message);
            router.refresh();
          })
        }
      >
        Update status
      </Button>
    </div>
  );
}

export function ShipmentCreator({ orderId, canShip }: { orderId: string; canShip: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [rocketPending, startRocket] = React.useTransition();
  const bound = createManualShipment.bind(null, orderId);
  const [state, action, pending] = useActionState<ActionState, FormData>(bound, {});

  React.useEffect(() => {
    if (state.ok) {
      toast.success(state.message);
      setOpen(false);
      router.refresh();
    } else if (state.message) toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  if (!canShip) return null;

  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() =>
          startRocket(async () => {
            const res = await createShiprocketShipment(orderId);
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            router.refresh();
          })
        }
        disabled={rocketPending}
        className="flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white transition-all hover:bg-navy-800 disabled:opacity-50"
      >
        {rocketPending ? <Loader2 className="size-3.5 animate-spin" /> : <Rocket className="size-3.5" />}
        Ship via Shiprocket
      </button>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 transition-all hover:border-brand-300 hover:text-brand-700"
      >
        <Truck className="size-3.5" /> Manual shipment
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} title="Create manual shipment" className="max-w-md">
        <form action={action} className="space-y-4">
          <div>
            <Label htmlFor="ship-courier">Courier name</Label>
            <Input id="ship-courier" name="courierName" placeholder="Delhivery / BlueDart / DTDC…" required />
            <FieldError message={state.errors?.courierName} />
          </div>
          <div>
            <Label htmlFor="ship-awb">AWB / tracking number</Label>
            <Input id="ship-awb" name="awbCode" required />
            <FieldError message={state.errors?.awbCode} />
          </div>
          <div>
            <Label htmlFor="ship-url">Tracking URL (optional)</Label>
            <Input id="ship-url" name="trackingUrl" placeholder="https://…" />
            <FieldError message={state.errors?.trackingUrl} />
          </div>
          <Button type="submit" variant="gradient" className="w-full" loading={pending}>
            Create shipment & mark shipped
          </Button>
        </form>
      </Dialog>
    </div>
  );
}

export function RefundCreator({
  orderId,
  maxRupees,
  disabled,
}: {
  orderId: string;
  maxRupees: number;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [amount, setAmount] = React.useState(maxRupees);
  const [reason, setReason] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-600 transition-all hover:shadow-soft disabled:opacity-40"
      >
        <IndianRupee className="size-3.5" /> Issue refund
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Issue refund" className="max-w-sm">
        <div className="space-y-4">
          <div>
            <Label htmlFor="refund-amount">Amount (₹) — max {maxRupees.toLocaleString("en-IN")}</Label>
            <Input
              id="refund-amount"
              type="number"
              min={1}
              max={maxRupees}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value) || 0)}
            />
          </div>
          <div>
            <Label htmlFor="refund-reason">Reason</Label>
            <Textarea
              id="refund-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="min-h-20"
              placeholder="Cancellation refund, damaged item…"
            />
          </div>
          <Button
            variant="destructive"
            className="w-full"
            loading={pending}
            disabled={amount <= 0 || amount > maxRupees}
            onClick={() =>
              startTransition(async () => {
                const res = await createRefund(orderId, amount, reason || "Refund");
                if (res.ok) {
                  toast.success(res.message);
                  setOpen(false);
                } else toast.error(res.message);
                router.refresh();
              })
            }
          >
            Refund ₹{amount.toLocaleString("en-IN")}
          </Button>
        </div>
      </Dialog>
    </>
  );
}

export function AdminNoteEditor({ orderId, initial }: { orderId: string; initial: string }) {
  const router = useRouter();
  const [note, setNote] = React.useState(initial);
  const [pending, startTransition] = React.useTransition();

  return (
    <div className="space-y-2">
      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="min-h-20"
        placeholder="Internal note (not visible to customer)…"
      />
      <Button
        variant="outline"
        size="sm"
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await saveAdminNote(orderId, note);
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            router.refresh();
          })
        }
      >
        Save note
      </Button>
    </div>
  );
}
