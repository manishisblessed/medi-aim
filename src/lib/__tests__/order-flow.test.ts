import { describe, it, expect } from "vitest";
import type { OrderStatus } from "@prisma/client";
import { ORDER_FLOW, allowedTransitions } from "@/lib/order-flow";

const ALL_STATUSES: OrderStatus[] = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
  "REFUNDED",
];

describe("allowedTransitions", () => {
  it("permits every consecutive step of the fulfilment flow", () => {
    // PENDING_PAYMENT→CONFIRMED→PROCESSING→PACKED→SHIPPED→OUT_FOR_DELIVERY→DELIVERED
    for (let i = 0; i < ORDER_FLOW.length - 1; i++) {
      expect(allowedTransitions(ORDER_FLOW[i])).toContain(ORDER_FLOW[i + 1]);
    }
  });

  it("never allows a transition back to the same status", () => {
    for (const s of ALL_STATUSES) {
      expect(allowedTransitions(s)).not.toContain(s);
    }
  });

  it("treats CANCELLED and REFUNDED as terminal", () => {
    expect(allowedTransitions("CANCELLED")).toEqual([]);
    expect(allowedTransitions("REFUNDED")).toEqual([]);
  });

  it("allows cancellation only before the parcel ships", () => {
    const cancellable = ALL_STATUSES.filter((s) => allowedTransitions(s).includes("CANCELLED"));
    expect(cancellable.sort()).toEqual(["CONFIRMED", "PACKED", "PENDING_PAYMENT", "PROCESSING"].sort());
    expect(allowedTransitions("SHIPPED")).not.toContain("CANCELLED");
    expect(allowedTransitions("DELIVERED")).not.toContain("CANCELLED");
  });

  it("only reaches REFUNDED through RETURNED", () => {
    for (const s of ALL_STATUSES.filter((x) => x !== "RETURNED")) {
      expect(allowedTransitions(s)).not.toContain("REFUNDED");
    }
    expect(allowedTransitions("RETURNED")).toEqual(["REFUNDED"]);
  });

  it("forbids shipping an unpaid order directly", () => {
    const fromPending = allowedTransitions("PENDING_PAYMENT");
    expect(fromPending).not.toContain("SHIPPED");
    expect(fromPending).not.toContain("DELIVERED");
  });

  it("only returns valid statuses", () => {
    for (const s of ALL_STATUSES) {
      for (const target of allowedTransitions(s)) {
        expect(ALL_STATUSES).toContain(target);
      }
    }
  });
});
