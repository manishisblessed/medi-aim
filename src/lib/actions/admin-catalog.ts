"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/auth/rbac";
import { productSchema, categorySchema, brandSchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";
import { audit } from "@/lib/audit";
import type { ActionState } from "@/lib/actions/auth";
import { z } from "zod";

async function requireCatalogStaff() {
  const user = await getCurrentUser();
  if (!user || !canAccessArea(user.role, "products")) return null;
  return user;
}

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let slug = slugify(base);
  let n = 1;
  while (true) {
    const existing = await db.product.findUnique({ where: { slug } });
    if (!existing || existing.id === excludeId) return slug;
    slug = `${slugify(base)}-${++n}`;
  }
}

// ── Products ──────────────────────────────────────────────────
export async function saveProduct(
  productId: string | null,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState & { productId?: string }> {
  const user = await requireCatalogStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  if (d.sellingPriceRupees > d.mrpRupees) {
    return { ok: false, errors: { sellingPriceRupees: ["Selling price cannot exceed MRP"] } };
  }

  // Compliance guard: scheduled drugs cannot be ACTIVE
  let status = d.status;
  if ((d.complianceClass === "SCHEDULE_DRUG" || d.requiresRx) && status === "ACTIVE") {
    status = "COMPLIANCE_HOLD";
  }

  // images: JSON array of urls in hidden field
  const imagesRaw = String(formData.get("images") ?? "[]");
  let imageUrls: string[] = [];
  try {
    imageUrls = z.array(z.string().url()).max(8).parse(JSON.parse(imagesRaw));
  } catch {
    imageUrls = [];
  }

  // specs: JSON array [{label,value}]
  const specsRaw = String(formData.get("specifications") ?? "[]");
  let specs: { label: string; value: string }[] = [];
  try {
    specs = z
      .array(z.object({ label: z.string().max(100), value: z.string().max(300) }))
      .max(30)
      .parse(JSON.parse(specsRaw));
  } catch {
    specs = [];
  }

  // qty tiers: JSON array [{minQty,percent}]
  const tiersRaw = String(formData.get("qtyTiers") ?? "[]");
  let tiers: { minQty: number; percent: number }[] = [];
  try {
    tiers = z
      .array(z.object({ minQty: z.coerce.number().int().min(2), percent: z.coerce.number().min(0.5).max(90) }))
      .max(10)
      .parse(JSON.parse(tiersRaw));
  } catch {
    tiers = [];
  }

  const skuTaken = await db.product.findFirst({
    where: { sku: d.sku, ...(productId ? { id: { not: productId } } : {}) },
    select: { id: true },
  });
  if (skuTaken) return { ok: false, errors: { sku: ["This SKU is already in use"] } };

  const data = {
    name: d.name,
    sku: d.sku,
    barcode: d.barcode || null,
    description: d.description,
    shortDescription: d.shortDescription || null,
    specifications: specs,
    categoryId: d.categoryId,
    brandId: d.brandId || null,
    mrp: Math.round(d.mrpRupees * 100),
    sellingPrice: Math.round(d.sellingPriceRupees * 100),
    wholesalePrice: d.wholesalePriceRupees ? Math.round(d.wholesalePriceRupees * 100) : null,
    gstRate: d.gstRate,
    hsnCode: d.hsnCode || null,
    minOrderQty: d.minOrderQty,
    b2bMinOrderQty: d.b2bMinOrderQty,
    maxOrderQty: d.maxOrderQty ?? null,
    weightGrams: d.weightGrams,
    status,
    complianceClass: d.complianceClass,
    requiresRx: d.requiresRx,
    complianceNote: d.complianceNote || null,
    manufacturer: d.manufacturer || null,
    isFeatured: d.isFeatured,
    isBestseller: d.isBestseller,
    isNewArrival: d.isNewArrival,
    searchKeywords: d.searchKeywords || null,
  };

  let id = productId;
  if (productId) {
    await db.product.update({ where: { id: productId }, data });
    await db.productImage.deleteMany({ where: { productId } });
    await db.qtyDiscount.deleteMany({ where: { productId } });
  } else {
    const slug = await uniqueSlug(d.name);
    const created = await db.product.create({ data: { ...data, slug } });
    id = created.id;
  }

  if (imageUrls.length > 0) {
    await db.productImage.createMany({
      data: imageUrls.map((url, i) => ({
        productId: id!,
        url,
        alt: d.name,
        sortOrder: i,
        isPrimary: i === 0,
      })),
    });
  }
  if (tiers.length > 0) {
    await db.qtyDiscount.createMany({
      data: tiers.map((t) => ({ productId: id!, minQty: t.minQty, percent: t.percent })),
      skipDuplicates: true,
    });
  }

  await audit({
    actorId: user.id,
    action: productId ? "product.update" : "product.create",
    entity: "product",
    entityId: id,
    meta: { name: d.name, sku: d.sku, status },
  });

  revalidatePath("/admin/products");
  revalidatePath("/shop");
  return {
    ok: true,
    message: productId
      ? "Product updated."
      : status === "COMPLIANCE_HOLD" && d.status === "ACTIVE"
        ? "Product created but placed on COMPLIANCE HOLD (regulated item)."
        : "Product created.",
    productId: id!,
  };
}

export async function deleteProduct(productId: string): Promise<ActionState> {
  const user = await requireCatalogStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const orderCount = await db.orderItem.count({ where: { productId } });
  if (orderCount > 0) {
    await db.product.update({ where: { id: productId }, data: { status: "INACTIVE" } });
    await audit({ actorId: user.id, action: "product.deactivate", entity: "product", entityId: productId });
    revalidatePath("/admin/products");
    return { ok: true, message: "Product has orders — deactivated instead of deleted." };
  }

  await db.product.delete({ where: { id: productId } });
  await audit({ actorId: user.id, action: "product.delete", entity: "product", entityId: productId });
  revalidatePath("/admin/products");
  return { ok: true, message: "Product deleted." };
}

// ── Categories ────────────────────────────────────────────────
export async function saveCategory(
  categoryId: string | null,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requireCatalogStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  const data = {
    name: d.name,
    description: d.description || null,
    parentId: d.parentId || null,
    icon: d.icon || null,
    imageUrl: d.imageUrl || null,
    isActive: d.isActive,
    sortOrder: d.sortOrder,
  };

  if (categoryId) {
    if (data.parentId === categoryId) return { ok: false, message: "A category cannot be its own parent." };
    await db.category.update({ where: { id: categoryId }, data });
  } else {
    let slug = slugify(d.name);
    const exists = await db.category.findUnique({ where: { slug } });
    if (exists) slug = `${slug}-${Date.now().toString(36)}`;
    await db.category.create({ data: { ...data, slug } });
  }

  await audit({
    actorId: user.id,
    action: categoryId ? "category.update" : "category.create",
    entity: "category",
    entityId: categoryId,
    meta: { name: d.name },
  });
  revalidatePath("/admin/categories");
  return { ok: true, message: categoryId ? "Category updated." : "Category created." };
}

export async function deleteCategory(categoryId: string): Promise<ActionState> {
  const user = await requireCatalogStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const productCount = await db.product.count({ where: { categoryId } });
  if (productCount > 0) {
    return { ok: false, message: `Category has ${productCount} products — move them first.` };
  }
  await db.category.delete({ where: { id: categoryId } });
  revalidatePath("/admin/categories");
  return { ok: true, message: "Category deleted." };
}

// ── Brands ────────────────────────────────────────────────────
export async function saveBrand(
  brandId: string | null,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requireCatalogStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const parsed = brandSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  if (brandId) {
    await db.brand.update({
      where: { id: brandId },
      data: { name: d.name, logoUrl: d.logoUrl || null, isActive: d.isActive, featured: d.featured },
    });
  } else {
    let slug = slugify(d.name);
    const exists = await db.brand.findUnique({ where: { slug } });
    if (exists) slug = `${slug}-${Date.now().toString(36)}`;
    await db.brand.create({
      data: { name: d.name, slug, logoUrl: d.logoUrl || null, isActive: d.isActive, featured: d.featured },
    });
  }
  revalidatePath("/admin/brands");
  return { ok: true, message: brandId ? "Brand updated." : "Brand created." };
}

export async function deleteBrand(brandId: string): Promise<ActionState> {
  const user = await requireCatalogStaff();
  if (!user) return { ok: false, message: "Not authorized." };
  await db.product.updateMany({ where: { brandId }, data: { brandId: null } });
  await db.brand.delete({ where: { id: brandId } });
  revalidatePath("/admin/brands");
  return { ok: true, message: "Brand deleted (products kept, unlinked)." };
}

// ── Bulk CSV import ───────────────────────────────────────────
const csvRowSchema = z.object({
  name: z.string().min(3),
  sku: z.string().min(2),
  category: z.string().min(2),
  brand: z.string().optional(),
  mrp: z.coerce.number().positive(),
  sellingPrice: z.coerce.number().positive(),
  wholesalePrice: z.coerce.number().optional(),
  gstRate: z.coerce.number().min(0).max(28).default(12),
  hsnCode: z.string().optional(),
  stock: z.coerce.number().int().nonnegative().default(0),
  minOrderQty: z.coerce.number().int().min(1).default(1),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
});

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (lines.length < 2) return [];
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cur += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  };
  const headers = parseLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = parseLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => (row[h] = (cells[i] ?? "").trim()));
    return row;
  });
}

export async function importProductsCsv(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requireCatalogStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, message: "Choose a CSV file." };
  if (file.size > 2 * 1024 * 1024) return { ok: false, message: "CSV too large (max 2 MB)." };

  const text = await file.text();
  const rows = parseCsv(text);
  if (rows.length === 0) return { ok: false, message: "No data rows found in the CSV." };
  if (rows.length > 1000) return { ok: false, message: "Max 1000 rows per import." };

  const warehouse = await db.warehouse.findFirst({ where: { isDefault: true } }) ??
    await db.warehouse.findFirst();

  let created = 0;
  let updated = 0;
  const errors: string[] = [];

  for (const [idx, raw] of rows.entries()) {
    const parsed = csvRowSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push(`Row ${idx + 2}: ${parsed.error.issues[0]?.message} (${parsed.error.issues[0]?.path.join(".")})`);
      continue;
    }
    const r = parsed.data;
    try {
      // resolve category by name (create if missing)
      let category = await db.category.findFirst({ where: { name: { equals: r.category, mode: "insensitive" } } });
      if (!category) {
        category = await db.category.create({
          data: { name: r.category, slug: `${slugify(r.category)}-${Date.now().toString(36)}` },
        });
      }
      let brandId: string | null = null;
      if (r.brand) {
        let brand = await db.brand.findFirst({ where: { name: { equals: r.brand, mode: "insensitive" } } });
        if (!brand) {
          brand = await db.brand.create({ data: { name: r.brand, slug: `${slugify(r.brand)}-${Date.now().toString(36)}` } });
        }
        brandId = brand.id;
      }

      const existing = await db.product.findUnique({ where: { sku: r.sku } });
      const base = {
        name: r.name,
        description: r.description || r.name,
        categoryId: category.id,
        brandId,
        mrp: Math.round(r.mrp * 100),
        sellingPrice: Math.round(r.sellingPrice * 100),
        wholesalePrice: r.wholesalePrice ? Math.round(r.wholesalePrice * 100) : null,
        gstRate: r.gstRate,
        hsnCode: r.hsnCode || null,
        minOrderQty: r.minOrderQty,
      };

      let productId: string;
      if (existing) {
        await db.product.update({ where: { id: existing.id }, data: base });
        productId = existing.id;
        updated++;
      } else {
        const p = await db.product.create({
          data: { ...base, sku: r.sku, slug: await uniqueSlug(r.name), status: "DRAFT" },
        });
        productId = p.id;
        created++;
        if (r.imageUrl && /^https?:\/\//.test(r.imageUrl)) {
          await db.productImage.create({
            data: { productId, url: r.imageUrl, isPrimary: true },
          });
        }
      }

      if (warehouse && r.stock > 0) {
        const inv = await db.inventory.findFirst({
          where: { productId, variantId: null, warehouseId: warehouse.id },
        });
        if (inv) {
          await db.inventory.update({ where: { id: inv.id }, data: { quantity: r.stock } });
        } else {
          await db.inventory.create({
            data: { productId, warehouseId: warehouse.id, quantity: r.stock },
          });
        }
      }
    } catch (err) {
      errors.push(`Row ${idx + 2}: ${err instanceof Error ? err.message.slice(0, 80) : "failed"}`);
    }
  }

  await audit({
    actorId: user.id,
    action: "product.bulk_import",
    entity: "product",
    meta: { created, updated, errors: errors.length },
  });
  revalidatePath("/admin/products");

  return {
    ok: true,
    message:
      `Imported: ${created} created, ${updated} updated (as DRAFT — review & activate).` +
      (errors.length ? ` ${errors.length} row(s) skipped: ${errors.slice(0, 3).join("; ")}` : ""),
  };
}
