"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  ImageOff,
} from "lucide-react";
import { cn, formatINR } from "@/lib/utils";
import {
  placeOrderAction,
  verifyPaymentAction,
  markPaymentFailed,
  type PlaceOrderResult,
} from "@/lib/actions/checkout";
import { AddressForm, type AddressValues } from "@/components/storefront/address-form";
import { Dialog } from "@/components/ui/dialog";
import { Textarea, Label } from "@/components/ui/fields";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface CheckoutTotals {
  itemCount: number;
  subtotalExTax: number;
  tax: number;
  discount: number;
  shipping: number;
  total: number;
  couponCode: string | null;
  lines: {
    itemId: string;
    name: string;
    quantity: number;
    lineTotal: number;
    imageUrl: string | null;
  }[];
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutClient({
  addresses,
  totals,
  codEnabled,
  onlineEnabled,
}: {
  addresses: (AddressValues & { id: string })[];
  totals: CheckoutTotals;
  codEnabled: boolean;
  onlineEnabled: boolean;
}) {
  const router = useRouter();
  const [addressId, setAddressId] = React.useState(addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? "");
  const [paymentMethod, setPaymentMethod] = React.useState<"RAZORPAY" | "COD">(
    onlineEnabled ? "RAZORPAY" : "COD"
  );
  const [note, setNote] = React.useState("");
  const [addOpen, setAddOpen] = React.useState(false);
  const [placing, setPlacing] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);

  const openRazorpay = async (result: PlaceOrderResult) => {
    const payment = result.payment!;
    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      toast.error("Could not load the payment window. Retry from your orders page.");
      router.push(`/account/orders/${result.orderId}`);
      return;
    }

    const rzp = new window.Razorpay({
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
        setVerifying(true);
        const verify = await verifyPaymentAction({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
        if (verify.ok && verify.redirect) {
          router.push(verify.redirect);
        } else {
          setVerifying(false);
          toast.error(verify.message ?? "Verification failed");
          router.push(`/account/orders/${result.orderId}`);
        }
      },
      modal: {
        ondismiss: async () => {
          await markPaymentFailed(payment.razorpayOrderId, "Checkout window closed");
          toast.info("Payment not completed — you can retry from My Orders.");
          router.push(`/account/orders/${result.orderId}`);
        },
      },
    });
    rzp.open();
  };

  const placeOrder = async () => {
    if (!addressId) {
      toast.error("Select or add a delivery address first.");
      return;
    }
    setPlacing(true);
    try {
      const formData = new FormData();
      formData.set("addressId", addressId);
      formData.set("paymentMethod", paymentMethod);
      formData.set("customerNote", note);
      const result = await placeOrderAction(formData);

      if (!result.ok) {
        toast.error(result.message ?? "Could not place order");
        setPlacing(false);
        return;
      }
      if (result.redirect) {
        router.push(result.redirect);
        return;
      }
      if (result.payment) {
        await openRazorpay(result);
        setPlacing(false);
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
      setPlacing(false);
    }
  };

  if (verifying) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-28 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-brand-50">
          <Loader2 className="size-8 animate-spin text-brand-600" />
        </span>
        <h1 className="mt-6 text-xl font-extrabold text-navy-900">Verifying your payment…</h1>
        <p className="mt-2 text-sm text-slate-500">
          Hold on — confirming the transaction with the payment gateway. Don&apos;t close this tab.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="animate-fade-up text-3xl font-extrabold tracking-tight text-navy-900">Checkout</h1>
      <span className="mt-3 block h-1 w-16 animate-fade-up rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Address */}
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-navy-900">
                <MapPin className="size-5 text-brand-600" /> Delivery Address
              </h2>
              <button
                onClick={() => setAddOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-dashed border-brand-300 px-3 py-1.5 text-xs font-bold text-brand-700 transition-all hover:bg-brand-50"
              >
                <Plus className="size-3.5" /> Add new
              </button>
            </div>

            {addresses.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                No saved addresses yet — add one to continue.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {addresses.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setAddressId(a.id)}
                    className={cn(
                      "relative rounded-2xl border-2 p-4 text-left transition-all duration-300",
                      addressId === a.id
                        ? "border-brand-500 bg-brand-50/50 shadow-soft"
                        : "border-slate-100 hover:border-brand-200"
                    )}
                  >
                    {addressId === a.id && (
                      <CheckCircle2 className="absolute right-3 top-3 size-5 animate-scale-in text-brand-600" />
                    )}
                    <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                      {a.label} {a.isDefault && "· Default"}
                    </p>
                    <p className="mt-1 text-sm font-bold text-navy-900">{a.fullName}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                      {a.line1}
                      {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} — {a.pincode}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">📞 {a.phone}</p>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Payment method */}
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-navy-900">
              <CreditCard className="size-5 text-brand-600" /> Payment Method
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <PaymentOption
                active={paymentMethod === "RAZORPAY"}
                disabled={!onlineEnabled}
                onClick={() => setPaymentMethod("RAZORPAY")}
                icon={CreditCard}
                title="Pay Online"
                subtitle={
                  onlineEnabled
                    ? "UPI · Cards · Net Banking · Wallets"
                    : "Currently unavailable"
                }
              />
              <PaymentOption
                active={paymentMethod === "COD"}
                disabled={!codEnabled}
                onClick={() => setPaymentMethod("COD")}
                icon={Banknote}
                title="Cash on Delivery"
                subtitle={codEnabled ? "Pay when your order arrives" : "Currently unavailable"}
              />
            </div>
          </section>

          {/* Note */}
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
            <Label htmlFor="order-note">Order note (optional)</Label>
            <Textarea
              id="order-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Delivery instructions, GST requirements, etc."
              className="min-h-[80px]"
            />
          </section>
        </div>

        {/* Summary */}
        <aside>
          <div className="sticky top-36 animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
            <h2 className="text-lg font-extrabold text-navy-900">Order Summary</h2>
            <div className="mt-4 max-h-56 space-y-3 overflow-y-auto pr-1">
              {totals.lines.map((l) => (
                <div key={l.itemId} className="flex items-center gap-3">
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-slate-50">
                    {l.imageUrl ? (
                      <Image src={l.imageUrl} alt="" fill sizes="48px" className="object-contain p-1" />
                    ) : (
                      <ImageOff className="m-auto size-5 text-slate-200" />
                    )}
                    <span className="absolute -right-0 -top-0 flex size-4 items-center justify-center rounded-full bg-navy-900 text-[9px] font-bold text-white">
                      {l.quantity}
                    </span>
                  </span>
                  <p className="line-clamp-2 flex-1 text-xs font-semibold text-navy-800">{l.name}</p>
                  <p className="text-xs font-bold text-navy-900">{formatINR(l.lineTotal)}</p>
                </div>
              ))}
            </div>

            <dl className="mt-5 space-y-2 border-t border-dashed border-slate-200 pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal (ex. GST)</dt>
                <dd className="font-semibold">{formatINR(totals.subtotalExTax)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">GST</dt>
                <dd className="font-semibold">{formatINR(totals.tax)}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <dt>Discount ({totals.couponCode})</dt>
                  <dd className="font-bold">−{formatINR(totals.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-slate-500">Shipping</dt>
                <dd className="font-semibold">
                  {totals.shipping === 0 ? "FREE" : formatINR(totals.shipping)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-dashed border-slate-200 pt-3 text-base">
                <dt className="font-extrabold text-navy-900">Total payable</dt>
                <dd className="font-extrabold text-navy-900">{formatINR(totals.total)}</dd>
              </div>
            </dl>

            <button
              onClick={placeOrder}
              disabled={placing || !addressId}
              className="btn-gradient shine mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-soft disabled:opacity-50"
            >
              {placing ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Placing order…
                </>
              ) : paymentMethod === "COD" ? (
                "Place Order (COD)"
              ) : (
                `Pay ${formatINR(totals.total)}`
              )}
            </button>

            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="size-3.5 text-emerald-500" />
              Payments verified server-side · 256-bit encryption
            </p>
          </div>
        </aside>
      </div>

      <Dialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add delivery address"
        className="max-w-xl"
      >
        <AddressForm onSaved={() => setAddOpen(false)} />
      </Dialog>
    </div>
  );
}

function PaymentOption({
  active,
  disabled,
  onClick,
  icon: Icon,
  title,
  subtitle,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "relative rounded-2xl border-2 p-4 text-left transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-50",
        active ? "border-brand-500 bg-brand-50/50 shadow-soft" : "border-slate-100 hover:border-brand-200"
      )}
    >
      {active && <CheckCircle2 className="absolute right-3 top-3 size-5 animate-scale-in text-brand-600" />}
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-xl transition-all duration-300",
          active ? "bg-gradient-to-br from-brand-600 to-accent-500 text-white" : "bg-slate-100 text-slate-500"
        )}
      >
        <Icon className="size-5" />
      </span>
      <p className="mt-3 text-sm font-bold text-navy-900">{title}</p>
      <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
    </button>
  );
}
