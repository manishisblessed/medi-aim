import type { Metadata } from "next";
import { ScrollText } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/admin/page-header";
import { AdminSearch, FilterTabs } from "@/components/admin/search-input";
import { Pager } from "@/components/admin/pager";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Audit Log — Admin" };
export const dynamic = "force-dynamic";

const PER_PAGE = 50;

const ENTITY_TABS = [
  { value: "", label: "All" },
  { value: "order", label: "Orders" },
  { value: "product", label: "Products" },
  { value: "user", label: "Users" },
  { value: "business_profile", label: "B2B" },
  { value: "coupon", label: "Coupons" },
  { value: "setting", label: "Settings" },
];

function actionTone(action: string): "success" | "destructive" | "warning" | "outline" {
  if (/delete|suspend|reject|cancel/i.test(action)) return "destructive";
  if (/create|approve|activate/i.test(action)) return "success";
  if (/update|change|set/i.test(action)) return "warning";
  return "outline";
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("audit");
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);

  const where: Prisma.AuditLogWhereInput = {};
  if (sp.entity) where.entity = sp.entity;
  if (sp.q) {
    where.OR = [
      { action: { contains: sp.q, mode: "insensitive" } },
      { entityId: { contains: sp.q } },
      { actor: { is: { name: { contains: sp.q, mode: "insensitive" } } } },
      { actor: { is: { email: { contains: sp.q, mode: "insensitive" } } } },
    ];
  }

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      include: { actor: { select: { name: true, email: true, role: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.auditLog.count({ where }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Audit log" description={`${total} recorded action${total === 1 ? "" : "s"}`} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminSearch placeholder="Search action, entity id, staff…" />
        <FilterTabs param="entity" options={ENTITY_TABS} />
      </div>

      {logs.length === 0 ? (
        <div className="animate-fade-up rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center shadow-soft">
          <ScrollText className="mx-auto size-10 text-slate-200" />
          <p className="mt-3 text-sm font-bold text-navy-900">No audit entries</p>
          <p className="mt-1 text-xs text-slate-400">Staff actions will be recorded here automatically.</p>
        </div>
      ) : (
        <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-bold">Action</th>
                <th className="px-5 py-3 font-bold">Entity</th>
                <th className="px-5 py-3 font-bold">Actor</th>
                <th className="px-5 py-3 font-bold">Details</th>
                <th className="px-5 py-3 font-bold">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {logs.map((log) => (
                <tr key={log.id} className="align-top transition-colors hover:bg-brand-50/30">
                  <td className="px-5 py-3">
                    <Badge variant={actionTone(log.action)}>{log.action}</Badge>
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-xs font-bold text-navy-900">{log.entity}</p>
                    {log.entityId && <p className="font-mono text-[10px] text-slate-400">{log.entityId}</p>}
                  </td>
                  <td className="px-5 py-3">
                    {log.actor ? (
                      <>
                        <p className="text-xs font-bold text-navy-900">{log.actor.name}</p>
                        <p className="text-[10px] text-slate-400">{log.actor.role.replaceAll("_", " ")}</p>
                      </>
                    ) : (
                      <p className="text-xs text-slate-400">system</p>
                    )}
                  </td>
                  <td className="max-w-md px-5 py-3">
                    {log.meta ? (
                      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-[10px] leading-relaxed text-slate-600">
                        {JSON.stringify(log.meta)}
                      </pre>
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-400">{formatDateTime(log.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager page={page} totalPages={Math.max(Math.ceil(total / PER_PAGE), 1)} />
    </div>
  );
}
