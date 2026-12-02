import { describe, it, expect } from "vitest";
import type { B2BPriceList, QtyDiscount } from "@prisma/client";
import { resolvePrice, splitGst, gstBreakup, type PriceContext } from "@/lib/pricing";

const product = {
  id: "prod_1",
  mrp: 150000, // ₹1,500
  sellingPrice: 120000, // ₹1,200
  wholesalePrice: 100000, // ₹1,000
  minOrderQty: 1,
  b2bMinOrderQty: 5,
};

const tier = (minQty: number, percent: number): QtyDiscount => ({
  id: `tier_${minQty}`,
  productId: product.id,
  minQty,
  percent,
});

const negotiated = (price: number, minQty = 1): B2BPriceList => ({
  id: "npl_1",
  userId: "user_1",
  productId: product.id,
  price,
  minQty,
  note: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const b2c: PriceContext = { isB2B: false };
const b2b = (priceList?: B2BPriceList): PriceContext => ({
  isB2B: true,
  priceList: priceList ? new Map([[priceList.productId, priceList]]) : undefined,
});

describe("resolvePrice — B2C", () => {
  it("returns the retail selling price by default", () => {
    const r = resolvePrice(product, b2c, 1);
    expect(r).toMatchObject({ unitPrice: 120000, mrp: 150000, source: "retail", minQty: 1 });
  });

  it("applies a quantity tier at the threshold, off the selling price", () => {
    const r = resolvePrice({ ...product, qtyDiscounts: [tier(10, 5)] }, b2c, 10);
    expect(r.unitPrice).toBe(114000); // 120000 - 5%
    expect(r.source).toBe("qty_tier");
  });

  it("does not apply a tier below the threshold", () => {
    const r = resolvePrice({ ...product, qtyDiscounts: [tier(10, 5)] }, b2c, 9);
    expect(r.source).toBe("retail");
    expect(r.unitPrice).toBe(120000);
  });

  it("picks the deepest tier the quantity qualifies for", () => {
    const tiers = [tier(10, 5), tier(50, 12), tier(100, 20)];
    const r = resolvePrice({ ...product, qtyDiscounts: tiers }, b2c, 60);
    expect(r.unitPrice).toBe(Math.round(120000 * 0.88));
  });
});

describe("resolvePrice — B2B", () => {
  it("falls back to the wholesale price with the B2B min order qty", () => {
    const r = resolvePrice(product, b2b(), 5);
    expect(r).toMatchObject({ unitPrice: 100000, source: "wholesale", minQty: 5 });
  });

  it("uses selling price when no wholesale price is set", () => {
    const r = resolvePrice({ ...product, wholesalePrice: null }, b2b(), 5);
    expect(r).toMatchObject({ unitPrice: 120000, source: "retail" });
  });

  it("negotiated price beats tiers and wholesale", () => {
    const r = resolvePrice(
      { ...product, qtyDiscounts: [tier(5, 10)] },
      b2b(negotiated(90000)),
      10
    );
    expect(r).toMatchObject({ unitPrice: 90000, source: "negotiated" });
  });

  it("ignores a negotiated price below its minimum quantity", () => {
    const r = resolvePrice(product, b2b(negotiated(90000, 50)), 10);
    expect(r.source).toBe("wholesale");
    expect(r.unitPrice).toBe(100000);
  });

  it("applies qty tiers to the wholesale base, not the retail price", () => {
    const r = resolvePrice({ ...product, qtyDiscounts: [tier(10, 10)] }, b2b(), 10);
    expect(r.unitPrice).toBe(90000); // 100000 - 10%
    expect(r.source).toBe("qty_tier");
  });
});

describe("splitGst", () => {
  it("splits a GST-inclusive price exactly", () => {
    expect(splitGst(11200, 12)).toEqual({ base: 10000, tax: 1200 });
  });

  it("base + tax always equals the inclusive amount, even with rounding", () => {
    for (const [amount, rate] of [
      [99999, 18],
      [12345, 5],
      [100, 12],
      [1, 28],
    ] as const) {
      const { base, tax } = splitGst(amount, rate);
      expect(base + tax).toBe(amount);
      expect(base).toBeGreaterThanOrEqual(0);
      expect(tax).toBeGreaterThanOrEqual(0);
    }
  });

  it("is a no-op for a 0% rate", () => {
    expect(splitGst(5000, 0)).toEqual({ base: 5000, tax: 0 });
  });
});

describe("gstBreakup", () => {
  it("charges IGST only for inter-state supply", () => {
    expect(gstBreakup(1200, true)).toEqual({ cgst: 0, sgst: 0, igst: 1200 });
  });

  it("splits CGST/SGST equally intra-state and loses no paise on odd amounts", () => {
    const { cgst, sgst, igst } = gstBreakup(1201, false);
    expect(igst).toBe(0);
    expect(cgst + sgst).toBe(1201);
    expect(Math.abs(cgst - sgst)).toBeLessThanOrEqual(1);
  });
});
