import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import type { ProductCardData } from "@/components/storefront/product-card";

export const productCardInclude = {
  images: { orderBy: [{ isPrimary: "desc" as const }, { sortOrder: "asc" as const }], take: 1 },
  brand: { select: { name: true } },
  inventory: { select: { quantity: true, reserved: true } },
} satisfies Prisma.ProductInclude;

type ProductWithCard = Prisma.ProductGetPayload<{ include: typeof productCardInclude }>;

export function toCardData(p: ProductWithCard): ProductCardData {
  const stock = p.inventory.reduce((n, i) => n + Math.max(i.quantity - i.reserved, 0), 0);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    mrp: p.mrp,
    sellingPrice: p.sellingPrice,
    wholesalePrice: p.wholesalePrice,
    minOrderQty: p.minOrderQty,
    b2bMinOrderQty: p.b2bMinOrderQty,
    avgRating: p.avgRating,
    reviewCount: p.reviewCount,
    isBestseller: p.isBestseller,
    isNewArrival: p.isNewArrival,
    imageUrl: p.images[0]?.url ?? null,
    brandName: p.brand?.name ?? null,
    inStock: stock > 0,
  };
}

export const getActiveCategories = cache(async () => {
  return db.category.findMany({
    where: { isActive: true, parentId: null },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      imageUrl: true,
      icon: true,
      _count: { select: { products: { where: { status: "ACTIVE" } } } },
    },
  });
});

export async function getProductsByFlag(
  flag: "isFeatured" | "isBestseller" | "isNewArrival",
  take = 8
) {
  const products = await db.product.findMany({
    where: { status: "ACTIVE", [flag]: true },
    include: productCardInclude,
    orderBy: { updatedAt: "desc" },
    take,
  });
  return products.map(toCardData);
}

export interface ShopFilters {
  q?: string;
  category?: string; // slug
  brand?: string; // slug
  minPrice?: number; // rupees
  maxPrice?: number; // rupees
  inStock?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "popular" | "rating";
  page?: number;
  perPage?: number;
}

export async function queryProducts(filters: ShopFilters) {
  const page = Math.max(filters.page ?? 1, 1);
  const perPage = Math.min(Math.max(filters.perPage ?? 24, 1), 60);

  const where: Prisma.ProductWhereInput = { status: "ACTIVE" };

  if (filters.q) {
    const q = filters.q.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      { searchKeywords: { contains: q, mode: "insensitive" } },
      { brand: { is: { name: { contains: q, mode: "insensitive" } } } },
    ];
  }
  if (filters.category) {
    where.category = {
      is: { OR: [{ slug: filters.category }, { parent: { is: { slug: filters.category } } }] },
    };
  }
  if (filters.brand) where.brand = { is: { slug: filters.brand } };
  if (filters.minPrice) where.sellingPrice = { gte: Math.round(filters.minPrice * 100) };
  if (filters.maxPrice) {
    where.sellingPrice = {
      ...(where.sellingPrice as object | undefined),
      lte: Math.round(filters.maxPrice * 100),
    };
  }
  if (filters.inStock) {
    where.inventory = { some: { quantity: { gt: 0 } } };
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    filters.sort === "price_asc"
      ? { sellingPrice: "asc" }
      : filters.sort === "price_desc"
        ? { sellingPrice: "desc" }
        : filters.sort === "popular"
          ? { soldCount: "desc" }
          : filters.sort === "rating"
            ? { avgRating: "desc" }
            : { createdAt: "desc" };

  const [items, total] = await Promise.all([
    db.product.findMany({
      where,
      include: productCardInclude,
      orderBy,
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    db.product.count({ where }),
  ]);

  return {
    products: items.map(toCardData),
    total,
    page,
    perPage,
    totalPages: Math.max(Math.ceil(total / perPage), 1),
  };
}

export async function getWishlistProductIds(userId: string | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  const rows = await db.wishlistItem.findMany({
    where: { userId },
    select: { productId: true },
  });
  return new Set(rows.map((r) => r.productId));
}

export async function getActiveBrands() {
  return db.brand.findMany({
    where: { isActive: true },
    orderBy: [{ featured: "desc" }, { name: "asc" }],
    select: { id: true, name: true, slug: true, logoUrl: true, featured: true },
  });
}
