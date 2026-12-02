import type { Metadata } from "next";
import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR, formatDateTime, formatDate } from "@/lib/utils";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/admin/page-header";
import { FilterTabs } from "@/components/admin/search-input";
import { Pager } from "@/components/admin/pager";
import { QuotationStatusBadge } from "@/components/order-status-badge";
import { QuoteResponseForm } from "./quote-response-form";

export const metadata: Metadata = { title: "Quotations — Admin" };
export const dynamic = "force-dynamic";

const PER_PAGE = 15;

export default async function AdminQuotesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("b2b");
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);

  const where: Prisma.QuotationWhereInput = {};
  const tab = sp.status ?? "open";
  if (tab === "open") where.status = { in: ["REQUESTED", "UNDER_REVIEW"] };
  else if (tab === "quoted") where.status = "QUOTED";
  else if (tab === "closed") where.status = { in: ["ACCEPTED", "REJECTED", "EXPIRED", "CONVERTED"] };

  const openCount = await db.quotation.count({ where: { status: { in: ["REQUESTED", "UNDER_REVIEW"] } } });

  const [quotes, total] = await Promise.all([
    db.quotation.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            businessProfile: { select: { businessName: true } },
          },
        },
        items: { include: { product: { select: { name: true, sku: true, sellingPrice: true } } } },
        order: { select: { id: true, orderNumber: true } },
      },
      orderBy: { createdAt: "asc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.quotation.count({ where }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="RFQ desk"
        description={`${openCount} request${openCount === 1 ? "" : "s"} awaiting a quote`}
      />

      <FilterTabs
        param="status"
        options={[
          { value: "open", label: `Open (${openCount})` },
          { value: "quoted", label: "Quoted" },
          { value: "closed", label: "Closed" },
          { value: "all", label: "All" },
        ]}
      />

      {quotes.length === 0 ? (
        <div className="animate-fade-up rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center shadow-soft">
          <FileSpreadsheet className="mx-auto size-10 text-slate-200" />
          <p className="mt-3 text-sm font-bold text-navy-900">No quotations</p>
          <p className="mt-1 text-xs text-slate-400">Requests for quotation from B2B buyers will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {quotes.map((q, i) => (
            <section
              key={q.id}
              className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft transition-shadow hover:shadow-lift"
              style={{ animationDelay: `${Math.min(i * 60, 300)}ms` }}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold text-navy-900">{q.quoteNumber}</h2>
                    <QuotationStatusBadge status={q.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    <Link href={`/admin/customers/${q.user.id}`} className="font-bold text-brand-700 hover:underline">
                      {q.user.businessProfile?.businessName || q.user.name}
                    </Link>{" "}
                    · {q.user.email} · {formatDateTime(q.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {q.order && (
                    <Link
                      href={`/admin/orders/${q.order.id}`}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 hover:border-brand-300 hover:text-brand-700"
                    >
                      Order {q.order.orderNumber}
                    </Link>
                  )}
                  {["REQUESTED", "UNDER_REVIEW", "QUOTED"].includes(q.status) && (
                    <QuoteResponseForm
                      quotationId={q.id}
                      quoteNumber={q.quoteNumber}
                      defaultNote={q.adminNote}
                      lines={q.items.map((it) => ({
                        itemId: it.id,
                        productName: it.product.name,
                        sku: it.product.sku,
                        quantity: it.quantity,
                        askedPrice: it.askedPrice,
                        quotedPrice: it.quotedPrice,
                        listedPrice: it.product.sellingPrice,
                      }))}
                    />
                  )}
                </div>
              </div>

              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-2 font-bold">Product</th>
                      <th className="px-4 py-2 text-right font-bold">Qty</th>
                      <th className="px-4 py-2 text-right font-bold">Listed</th>
                      <th className="px-4 py-2 text-right font-bold">Asked</th>
                      <th className="px-4 py-2 text-right font-bold">Quoted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {q.items.map((it) => (
                      <tr key={it.id}>
                        <td className="px-4 py-2">
                          <p className="font-semibold text-navy-900">{it.product.name}</p>
                          <p className="text-[10px] text-slate-400">SKU {it.product.sku}</p>
                        </td>
                        <td className="px-4 py-2 text-right font-bold text-navy-900">{it.quantity}</td>
                        <td className="px-4 py-2 text-right text-slate-500">{formatINR(it.product.sellingPrice)}</td>
                        <td className="px-4 py-2 text-right text-slate-500">
                          {it.askedPrice != null ? formatINR(it.askedPrice) : "—"}
                        </td>
                        <td className="px-4 py-2 text-right font-extrabold text-brand-700">
                          {it.quotedPrice != null ? formatINR(it.quotedPrice) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="space-y-1">
                  {q.message && <p><b className="text-navy-900">Buyer note:</b> {q.message}</p>}
                  {q.adminNote && <p><b className="text-navy-900">Our note:</b> {q.adminNote}</p>}
                </div>
                <div className="text-right">
                  {q.quotedTotal != null && (
                    <p className="text-sm font-extrabold text-navy-900">Quoted total: {formatINR(q.quotedTotal)}</p>
                  )}
                  {q.validUntil && <p>Valid until {formatDate(q.validUntil)}</p>}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      <Pager page={page} totalPages={Math.max(Math.ceil(total / PER_PAGE), 1)} />
    </div>
  );
}
