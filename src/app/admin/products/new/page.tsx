import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/page-header";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "New Product — Admin" };
export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await requireStaff("products");
  const [categories, brands] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="New Product" description="Create a catalogue listing." />
      <ProductForm categories={categories} brands={brands} />
    </div>
  );
}
