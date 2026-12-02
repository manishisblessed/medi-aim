"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, CreditCard, Loader2 } from "lucide-react";
import { cancelMyOrder, retryPaymentAction, verifyPaymentAction, markPaymentFailed } from "@/lib/actions/checkout";
import { ConfirmDialog } from "@/components/ui/dialog";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2 text-sm font-bold text-red-600 transition-all hover:bg-red-50"
      >
        <Ban className="size-4" /> Cancel order
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Cancel this order?"
        description="Stock will be released and any captured payment will be refunded by our team."
        confirmLabel="Yes, cancel order"
        destructive
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            const res = await cancelMyOrder(orderId, "Cancelled by customer");
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            setOpen(false);
            router.refresh();
          })
        }
      />
    </>
  );
}

export function RetryPaymentButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  const retry = async () => {
    setLoading(true);
    try {
      const result = await retryPaymentAction(orderId);
      if (!result.ok || !result.payment) {
        toast.error(result.message ?? "Could not start payment");
        return;
      }
      const loaded = await new Promise<boolean>((resolve) => {
        if (window.Razorpay) return resolve(true);
        const s = document.createElement("script");
        s.src = "https://checkout.razorpay.com/v1/checkout.js";
        s.onload = () => resolve(true);
        s.onerror = () => resolve(false);
        document.body.appendChild(s);
      });
      if (!loaded || !window.Razorpay) {
        toast.error("Could not load the payment window.");
        return;
      }
      const payment = result.payment;
      new window.Razorpay({
        key: payment.keyId,
        amount: payment.amount,
        currency: payment.currency,
        name: "All India Meditac",
        description: `Order ${result.orderNumber}`,
        order_id: payment.razorpayOrderId,
        prefill: { name: payment.name, email: payment.email, contact: payment.contact },
        theme: { color: "#0369a1" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verify = await verifyPaymentAction({
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
          if (verify.ok) {
            toast.success("Payment successful!");
            router.refresh();
          } else {
            toast.error(verify.message ?? "Verification failed");
          }
        },
        modal: {
          ondismiss: async () => {
            await markPaymentFailed(payment.razorpayOrderId, "Checkout window closed");
            router.refresh();
          },
        },
      }).open();
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={retry}
      disabled={loading}
      className="btn-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-bold text-white shadow-soft disabled:opacity-50"
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
      Pay now
    </button>
  );
}
