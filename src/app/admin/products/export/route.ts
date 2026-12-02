import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

function csvCell(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !canAccessArea(user.role, "products")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const products = await db.product.findMany({
    include: {
      category: { select: { name: true } },
      brand: { select: { name: true } },
      inventory: { select: { quantity: true } },
      images: { where: { isPrimary: true }, take: 1 },
    },
    orderBy: { name: "asc" },
  });

  const headers = [
    "name", "sku", "category", "brand", "mrp", "sellingPrice", "wholesalePrice",
    "gstRate", "hsnCode", "stock", "minOrderQty", "status", "description", "imageUrl",
  ];
  const rows = products.map((p) =>
    [
      p.name, p.sku, p.category.name, p.brand?.name ?? "",
      (p.mrp / 100).toFixed(2), (p.sellingPrice / 100).toFixed(2),
      p.wholesalePrice ? (p.wholesalePrice / 100).toFixed(2) : "",
      p.gstRate, p.hsnCode ?? "",
      p.inventory.reduce((n, i) => n + i.quantity, 0),
      p.minOrderQty, p.status, p.description.slice(0, 500), p.images[0]?.url ?? "",
    ].map(csvCell).join(",")
  );

  const csv = [headers.join(","), ...rows].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="products-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
