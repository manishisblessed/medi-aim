import type { Product, QtyDiscount, B2BPriceList } from "@prisma/client";

export interface PriceContext {
  isB2B: boolean;
  /** negotiated prices keyed by productId */
  priceList?: Map<string, B2BPriceList>;
}

export interface ResolvedPrice {
  /** unit price in paise, GST-inclusive as listed */
  unitPrice: number;
  mrp: number;
  source: "retail" | "wholesale" | "negotiated" | "qty_tier";
  minQty: number;
}

/**
 * Resolve the effective unit price for a buyer.
 * Order of precedence for B2B: negotiated price list → qty tier → wholesale → retail.
 */
export function resolvePrice(
  product: Pick<
    Product,
    "id" | "mrp" | "sellingPrice" | "wholesalePrice" | "minOrderQty" | "b2bMinOrderQty"
  > & { qtyDiscounts?: QtyDiscount[] },
  ctx: PriceContext,
  quantity = 1
): ResolvedPrice {
  const minQty = ctx.isB2B ? Math.max(product.b2bMinOrderQty, 1) : Math.max(product.minOrderQty, 1);

  if (ctx.isB2B) {
    const negotiated = ctx.priceList?.get(product.id);
    if (negotiated && quantity >= negotiated.minQty) {
      return { unitPrice: negotiated.price, mrp: product.mrp, source: "negotiated", minQty };
    }
    const base = product.wholesalePrice ?? product.sellingPrice;
    const tier = bestTier(product.qtyDiscounts, quantity);
    if (tier) {
      return {
        unitPrice: Math.round(base * (1 - tier.percent / 100)),
        mrp: product.mrp,
        source: "qty_tier",
        minQty,
      };
    }
    return {
      unitPrice: base,
      mrp: product.mrp,
      source: product.wholesalePrice ? "wholesale" : "retail",
      minQty,
    };
  }

  const tier = bestTier(product.qtyDiscounts, quantity);
  if (tier) {
    return {
      unitPrice: Math.round(product.sellingPrice * (1 - tier.percent / 100)),
      mrp: product.mrp,
      source: "qty_tier",
      minQty,
    };
  }
  return { unitPrice: product.sellingPrice, mrp: product.mrp, source: "retail", minQty };
}

function bestTier(tiers: QtyDiscount[] | undefined, qty: number): QtyDiscount | null {
  if (!tiers?.length) return null;
  const eligible = tiers.filter((t) => qty >= t.minQty).sort((a, b) => b.minQty - a.minQty);
  return eligible[0] ?? null;
}

/**
 * Split a GST-inclusive price into base + tax (prices in India are tax-inclusive).
 * Returns paise values. gstRate is a percent, e.g. 12.
 */
export function splitGst(inclusivePaise: number, gstRate: number) {
  const base = Math.round(inclusivePaise / (1 + gstRate / 100));
  return { base, tax: inclusivePaise - base };
}

/** CGST/SGST for intra-state, IGST for inter-state supply. */
export function gstBreakup(taxPaise: number, interState: boolean) {
  if (interState) return { cgst: 0, sgst: 0, igst: taxPaise };
  const half = Math.floor(taxPaise / 2);
  return { cgst: half, sgst: taxPaise - half, igst: 0 };
}

export const SELLER_STATE = "Delhi"; // place of business for GST supply-type decisions
