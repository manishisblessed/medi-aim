import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

const REVENUE_STATUSES = [
  "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED",
] as const;

function csvCell(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsvResponse(name: string, headers: string[], rows: unknown[][]) {
  const csv = [headers.join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

const paise = (n: number | null | undefined) => ((n ?? 0) / 100).toFixed(2);

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !canAccessArea(user.role, "reports")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") ?? "sales";
  const now = new Date();
  const to = sp.get("to") ? new Date(`${sp.get("to")}T23:59:59.999`) : now;
  const from = sp.get("from")
    ? new Date(`${sp.get("from")}T00:00:00`)
    : new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return NextResponse.json({ error: "Invalid date range" }, { status: 400 });
  }

  const orderWhere = {
    createdAt: { gte: from, lte: to },
    status: { in: [...REVENUE_STATUSES] },
  };

  if (type === "gst") {
    const invoices = await db.invoice.findMany({
      where: { issuedAt: { gte: from, lte: to } },
      include: { order: { select: { orderNumber: true, channel: true } } },
      orderBy: { issuedAt: "asc" },
    });
    return toCsvResponse(
      "gst-report",
      ["invoiceNumber", "orderNumber", "issuedAt", "channel", "placeOfSupply", "taxableValue", "cgst", "sgst", "igst", "shipping", "discount", "total"],
      invoices.map((i) => [
        i.invoiceNumber,
        i.order.orderNumber,
        i.issuedAt.toISOString().slice(0, 10),
        i.order.channel,
        i.placeOfSupply ?? "",
        paise(i.subtotal),
        paise(i.cgst),
        paise(i.sgst),
        paise(i.igst),
        paise(i.shipping),
        paise(i.discount),
        paise(i.total),
      ])
    );
  }

  if (type === "products") {
    const items = await db.orderItem.groupBy({
      by: ["productId", "name", "sku"],
      where: { order: orderWhere },
      _sum: { quantity: true, lineTotal: true, gstAmount: true },
      orderBy: { _sum: { lineTotal: "desc" } },
    });
    return toCsvResponse(
      "product-sales",
      ["name", "sku", "unitsSold", "gstCollected", "revenue"],
      items.map((i) => [i.name, i.sku, i._sum.quantity ?? 0, paise(i._sum.gstAmount), paise(i._sum.lineTotal)])
    );
  }

  if (type === "customers") {
    const grouped = await db.order.groupBy({
      by: ["userId"],
      where: orderWhere,
      _sum: { total: true },
      _count: true,
      orderBy: { _sum: { total: "desc" } },
    });
    const users = await db.user.findMany({
      where: { id: { in: grouped.map((g) => g.userId) } },
      select: {
        id: true, name: true, email: true, role: true,
        businessProfile: { select: { businessName: true, gstin: true } },
      },
    });
    const userOf = (id: string) => users.find((u) => u.id === id);
    return toCsvResponse(
      "customer-sales",
      ["name", "email", "type", "businessName", "gstin", "orders", "revenue"],
      grouped.map((g) => {
        const u = userOf(g.userId);
        return [
          u?.name ?? "",
          u?.email ?? "",
          u?.role === "B2B_CUSTOMER" ? "B2B" : "B2C",
          u?.businessProfile?.businessName ?? "",
          u?.businessProfile?.gstin ?? "",
          g._count,
          paise(g._sum.total),
        ];
      })
    );
  }

  // default: order-level sales report
  const orders = await db.order.findMany({
    where: orderWhere,
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });
  return toCsvResponse(
    "sales-report",
    ["orderNumber", "date", "channel", "status", "paymentMethod", "customer", "email", "subtotal", "discount", "gst", "shipping", "total", "coupon"],
    orders.map((o) => [
      o.orderNumber,
      o.createdAt.toISOString().slice(0, 10),
      o.channel,
      o.status,
      o.paymentMethod,
      o.user.name,
      o.user.email,
      paise(o.subtotal),
      paise(o.discount),
      paise(o.taxAmount),
      paise(o.shippingCharge),
      paise(o.total),
      o.couponCode ?? "",
    ])
  );
}
