import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/page-header";
import { CouponsClient, type CouponRow } from "./coupons-client";

export const metadata: Metadata = { title: "Coupons — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminCouponsPage() {
  await requireStaff("pricing");

  const coupons = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });

  const rows: CouponRow[] = coupons.map((c) => ({
    id: c.id,
    code: c.code,
    description: c.description,
    type: c.type,
    value: c.value,
    minOrderValue: c.minOrderValue,
    maxDiscount: c.maxDiscount,
    usageLimit: c.usageLimit,
    usedCount: c.usedCount,
    perUserLimit: c.perUserLimit,
    b2bOnly: c.b2bOnly,
    b2cOnly: c.b2cOnly,
    isActive: c.isActive,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Coupons"
        description={`${coupons.filter((c) => c.isActive).length} active of ${coupons.length} total`}
      />
      <CouponsClient coupons={rows} />
    </div>
  );
}
