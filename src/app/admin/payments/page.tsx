import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, IndianRupee, RotateCcw, Webhook, XCircle } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR, formatDateTime } from "@/lib/utils";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/admin/page-header";
import { FilterTabs } from "@/components/admin/search-input";
import { Pager } from "@/components/admin/pager";
import { Badge } from "@/components/ui/badge";
import { PaymentStatusBadge } from "@/components/order-status-badge";

export const metadata: Metadata = { title: "Payments — Admin" };
export const dynamic = "force-dynamic";

const PER_PAGE = 25;

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("payments");
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);
  const view = sp.view ?? "payments";

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [capturedToday, failedToday, refundSum, webhookErrors] = await Promise.all([
    db.payment.aggregate({
      where: { status: "CAPTURED", capturedAt: { gte: startOfToday } },
      _sum: { amount: true },
      _count: true,
    }),
    db.payment.count({ where: { status: "FAILED", updatedAt: { gte: startOfToday } } }),
    db.refund.aggregate({ where: { status: "PROCESSED" }, _sum: { amount: true } }),
    db.paymentWebhook.count({ where: { error: { not: null } } }),
  ]);

  const stats = [
    {
      label: "Captured today",
      value: formatINR(capturedToday._sum.amount ?? 0),
      sub: `${capturedToday._count} payment${capturedToday._count === 1 ? "" : "s"}`,
      icon: IndianRupee,
      tone: "from-emerald-500 to-teal-500",
    },
    {
      label: "Failed today",
      value: String(failedToday),
      sub: "attempts",
      icon: XCircle,
      tone: "from-rose-500 to-red-500",
    },
    {
      label: "Refunded (all time)",
      value: formatINR(refundSum._sum.amount ?? 0),
      sub: "processed refunds",
      icon: RotateCcw,
      tone: "from-amber-500 to-orange-500",
    },
    {
      label: "Webhook errors",
      value: String(webhookErrors),
      sub: "need attention",
      icon: Webhook,
      tone: "from-brand-600 to-accent-500",
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Payments" description="Transactions, refunds and gateway webhooks" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-4 shadow-soft"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="flex items-center gap-3">
              <span className={`flex size-10 items-center justify-center rounded-xl bg-gradient-to-br ${s.tone} text-white`}>
                <s.icon className="size-4.5" />
              </span>
              <div>
                <p className="text-lg font-extrabold text-navy-900">{s.value}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {s.label} · {s.sub}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <FilterTabs
        param="view"
        options={[
          { value: "payments", label: "Transactions" },
          { value: "refunds", label: "Refunds" },
          { value: "webhooks", label: "Webhook log" },
        ]}
      />

      {view === "refunds" ? (
        <RefundsTable page={page} />
      ) : view === "webhooks" ? (
        <WebhooksTable page={page} />
      ) : (
        <PaymentsTable page={page} status={sp.status} />
      )}
    </div>
  );
}

async function PaymentsTable({ page, status }: { page: number; status?: string }) {
  const where: Prisma.PaymentWhereInput = {};
  if (status && ["CREATED", "AUTHORIZED", "CAPTURED", "FAILED", "REFUNDED"].includes(status)) {
    where.status = status as Prisma.PaymentWhereInput["status"];
  }

  const [payments, total] = await Promise.all([
    db.payment.findMany({
      where,
      include: { order: { select: { id: true, orderNumber: true, channel: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.payment.count({ where }),
  ]);

  return (
    <>
      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">Order</th>
              <th className="px-5 py-3 font-bold">Provider reference</th>
              <th className="px-5 py-3 font-bold">Method</th>
              <th className="px-5 py-3 text-right font-bold">Amount</th>
              <th className="px-5 py-3 font-bold">Status</th>
              <th className="px-5 py-3 font-bold">When</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {payments.map((p) => (
              <tr key={p.id} className="transition-colors hover:bg-brand-50/30">
                <td className="px-5 py-3">
                  <Link href={`/admin/orders/${p.order.id}`} className="font-bold text-brand-700 hover:underline">
                    {p.order.orderNumber}
                  </Link>
                  <p className="text-[10px] uppercase text-slate-400">{p.order.channel}</p>
                </td>
                <td className="px-5 py-3">
                  <p className="font-mono text-xs text-slate-600">{p.providerPaymentId || p.providerOrderId || "—"}</p>
                  <p className="text-[10px] text-slate-400">{p.provider}</p>
                </td>
                <td className="px-5 py-3 text-xs font-semibold uppercase text-slate-500">{p.method || "—"}</td>
                <td className="px-5 py-3 text-right font-extrabold text-navy-900">{formatINR(p.amount)}</td>
                <td className="px-5 py-3">
                  <PaymentStatusBadge status={p.status} />
                  {p.failureReason && <p className="mt-1 max-w-48 text-[10px] text-red-500">{p.failureReason}</p>}
                </td>
                <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(p.capturedAt ?? p.createdAt)}</td>
              </tr>
            ))}
            {payments.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-400">No transactions yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} totalPages={Math.max(Math.ceil(total / PER_PAGE), 1)} />
    </>
  );
}

async function RefundsTable({ page }: { page: number }) {
  const [refunds, total] = await Promise.all([
    db.refund.findMany({
      include: { order: { select: { id: true, orderNumber: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.refund.count(),
  ]);

  return (
    <>
      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">Order</th>
              <th className="px-5 py-3 font-bold">Refund reference</th>
              <th className="px-5 py-3 text-right font-bold">Amount</th>
              <th className="px-5 py-3 font-bold">Reason</th>
              <th className="px-5 py-3 font-bold">Status</th>
              <th className="px-5 py-3 font-bold">When</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {refunds.map((r) => (
              <tr key={r.id} className="transition-colors hover:bg-brand-50/30">
                <td className="px-5 py-3">
                  <Link href={`/admin/orders/${r.order.id}`} className="font-bold text-brand-700 hover:underline">
                    {r.order.orderNumber}
                  </Link>
                </td>
                <td className="px-5 py-3 font-mono text-xs text-slate-600">{r.providerRefundId || "manual"}</td>
                <td className="px-5 py-3 text-right font-extrabold text-navy-900">{formatINR(r.amount)}</td>
                <td className="px-5 py-3 max-w-56 text-xs text-slate-500">{r.reason || "—"}</td>
                <td className="px-5 py-3">
                  <Badge variant={r.status === "PROCESSED" ? "success" : r.status === "FAILED" ? "destructive" : "warning"}>
                    {r.status}
                  </Badge>
                </td>
                <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(r.processedAt ?? r.createdAt)}</td>
              </tr>
            ))}
            {refunds.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-400">No refunds recorded.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} totalPages={Math.max(Math.ceil(total / PER_PAGE), 1)} />
    </>
  );
}

async function WebhooksTable({ page }: { page: number }) {
  const [hooks, total] = await Promise.all([
    db.paymentWebhook.findMany({
      orderBy: { receivedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.paymentWebhook.count(),
  ]);

  return (
    <>
      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">Event</th>
              <th className="px-5 py-3 font-bold">Event ID</th>
              <th className="px-5 py-3 font-bold">Verified</th>
              <th className="px-5 py-3 font-bold">Processed</th>
              <th className="px-5 py-3 font-bold">Received</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {hooks.map((h) => (
              <tr key={h.id} className="transition-colors hover:bg-brand-50/30">
                <td className="px-5 py-3">
                  <p className="font-bold text-navy-900">{h.eventType}</p>
                  <p className="text-[10px] text-slate-400">{h.provider}</p>
                  {h.error && <p className="mt-1 max-w-72 text-[10px] text-red-500">{h.error}</p>}
                </td>
                <td className="px-5 py-3 font-mono text-xs text-slate-500">{h.eventId}</td>
                <td className="px-5 py-3">
                  {h.verified ? (
                    <span className="flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <CheckCircle2 className="size-3.5" /> Yes
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-bold text-red-500">
                      <XCircle className="size-3.5" /> No
                    </span>
                  )}
                </td>
                <td className="px-5 py-3">
                  <Badge variant={h.processed ? "success" : "warning"}>{h.processed ? "Processed" : "Pending"}</Badge>
                </td>
                <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(h.receivedAt)}</td>
              </tr>
            ))}
            {hooks.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-400">
                  No webhook events received yet. Configure the Razorpay webhook URL to /api/payments/razorpay/webhook.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} totalPages={Math.max(Math.ceil(total / PER_PAGE), 1)} />
    </>
  );
}
