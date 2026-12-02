import type { Metadata } from "next";
import { requireStaff, STAFF_ROLES } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/page-header";
import { StaffClient, type StaffRow } from "./staff-client";

export const metadata: Metadata = { title: "Staff — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  const me = await requireStaff("staff");

  const staff = await db.user.findMany({
    where: { role: { in: STAFF_ROLES } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, email: true, phone: true, role: true, status: true, createdAt: true },
  });

  const rows: StaffRow[] = staff.map((s) => ({
    id: s.id,
    name: s.name,
    email: s.email,
    phone: s.phone,
    role: s.role,
    status: s.status,
    createdAt: s.createdAt.toISOString(),
    isSelf: s.id === me.id,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff & permissions"
        description={`${rows.length} staff account${rows.length === 1 ? "" : "s"} · role changes apply on next page load`}
      />
      <StaffClient staff={rows} />
    </div>
  );
}
