import type { OrderStatus } from "@prisma/client";

/** The happy-path fulfilment sequence, used for progress UIs. */
export const ORDER_FLOW: OrderStatus[] = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

/** Which statuses an admin may move an order to from its current status. */
export function allowedTransitions(current: OrderStatus): OrderStatus[] {
  switch (current) {
    case "PENDING_PAYMENT":
      return ["CONFIRMED", "CANCELLED"];
    case "CONFIRMED":
      return ["PROCESSING", "PACKED", "CANCELLED"];
    case "PROCESSING":
      return ["PACKED", "CANCELLED"];
    case "PACKED":
      return ["SHIPPED", "CANCELLED"];
    case "SHIPPED":
      return ["OUT_FOR_DELIVERY", "DELIVERED", "RETURNED"];
    case "OUT_FOR_DELIVERY":
      return ["DELIVERED", "RETURNED"];
    case "DELIVERED":
      return ["RETURNED"];
    case "RETURNED":
      return ["REFUNDED"];
    default:
      return [];
  }
}
