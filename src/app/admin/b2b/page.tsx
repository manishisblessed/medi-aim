import type { Metadata } from "next";
import Link from "next/link";
import { Building2, FileText } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/admin/page-header";
import { FilterTabs } from "@/components/admin/search-input";
import { Pager } from "@/components/admin/pager";
import { B2BStatusBadge } from "@/components/order-status-badge";
import { B2BReviewActions } from "./b2b-review-actions";

export const metadata: Metadata = { title: "B2B Approvals — Admin" };
export const dynamic = "force-dynamic";

const PER_PAGE = 15;

export default async function AdminB2BPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("b2b");
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);

  const where: Prisma.BusinessProfileWhereInput = {};
  const tab = sp.status ?? "PENDING";
  if (["PENDING", "APPROVED", "REJECTED", "SUSPENDED"].includes(tab)) {
    where.status = tab as "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  }

  const [profiles, total, counts] = await Promise.all([
    db.businessProfile.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        documents: true,
      },
      orderBy: { createdAt: "asc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.businessProfile.count({ where }),
    db.businessProfile.groupBy({ by: ["status"], _count: true }),
  ]);

  const countOf = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="B2B verification"
        description={`${countOf("PENDING")} application${countOf("PENDING") === 1 ? "" : "s"} awaiting review`}
      />

      <FilterTabs
        param="status"
        options={[
          { value: "PENDING", label: `Pending (${countOf("PENDING")})` },
          { value: "APPROVED", label: `Approved (${countOf("APPROVED")})` },
          { value: "REJECTED", label: `Rejected (${countOf("REJECTED")})` },
          { value: "SUSPENDED", label: `Suspended (${countOf("SUSPENDED")})` },
          { value: "all", label: "All" },
        ]}
      />

      {profiles.length === 0 ? (
        <div className="animate-fade-up rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center shadow-soft">
          <Building2 className="mx-auto size-10 text-slate-200" />
          <p className="mt-3 text-sm font-bold text-navy-900">Nothing here</p>
          <p className="mt-1 text-xs text-slate-400">No business applications match this filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {profiles.map((p, i) => (
            <section
              key={p.id}
              className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft transition-shadow hover:shadow-lift"
              style={{ animationDelay: `${Math.min(i * 60, 300)}ms` }}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold text-navy-900">{p.businessName}</h2>
                    <B2BStatusBadge status={p.status} />
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {p.businessType.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    <Link href={`/admin/customers/${p.user.id}`} className="font-bold text-brand-700 hover:underline">
                      {p.user.name}
                    </Link>{" "}
                    · {p.user.email}
                    {p.user.phone ? ` · ${p.user.phone}` : ""} · applied {formatDateTime(p.createdAt)}
                  </p>
                </div>
                <B2BReviewActions profileId={p.id} status={p.status} />
              </div>

              <div className="mt-4 grid gap-3 rounded-xl bg-slate-50/80 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="font-bold uppercase tracking-wider text-slate-400">GSTIN</p>
                  <p className="mt-0.5 font-mono font-bold text-navy-900">{p.gstin || "—"}</p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-slate-400">PAN</p>
                  <p className="mt-0.5 font-mono font-bold text-navy-900">{p.panNumber || "—"}</p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-slate-400">Drug license</p>
                  <p className="mt-0.5 font-mono font-bold text-navy-900">{p.drugLicenseNo || "—"}</p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-slate-400">Contact</p>
                  <p className="mt-0.5 font-bold text-navy-900">
                    {p.contactPerson || "—"}
                    {p.contactPhone ? ` · ${p.contactPhone}` : ""}
                  </p>
                </div>
              </div>

              {p.documents.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {p.documents.map((d) => (
                    <a
                      key={d.id}
                      href={d.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 transition-colors hover:border-brand-300 hover:text-brand-700"
                    >
                      <FileText className="size-3.5" /> {d.kind.replaceAll("_", " ")} · {d.fileName}
                    </a>
                  ))}
                </div>
              )}

              {p.status === "REJECTED" && p.rejectionReason && (
                <p className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-xs text-red-600">
                  <b>Rejection reason:</b> {p.rejectionReason}
                </p>
              )}
            </section>
          ))}
        </div>
      )}

      <Pager page={page} totalPages={Math.max(Math.ceil(total / PER_PAGE), 1)} />
    </div>
  );
}
