import { Badge } from "@/components/ui/badge";
import type { OrderStatus, PaymentStatus, B2BStatus, QuotationStatus, ShipmentStatus } from "@prisma/client";

const ORDER_STYLES: Record<OrderStatus, { label: string; variant: "default" | "success" | "warning" | "destructive" | "outline" | "teal" | "navy" | "gradient" }> = {
  PENDING_PAYMENT: { label: "Pending Payment", variant: "warning" },
  CONFIRMED: { label: "Confirmed", variant: "default" },
  PROCESSING: { label: "Processing", variant: "default" },
  PACKED: { label: "Packed", variant: "teal" },
  SHIPPED: { label: "Shipped", variant: "navy" },
  OUT_FOR_DELIVERY: { label: "Out for Delivery", variant: "teal" },
  DELIVERED: { label: "Delivered", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "destructive" },
  RETURNED: { label: "Returned", variant: "warning" },
  REFUNDED: { label: "Refunded", variant: "outline" },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const s = ORDER_STYLES[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

const PAYMENT_STYLES: Record<PaymentStatus, { label: string; variant: "default" | "success" | "warning" | "destructive" | "outline" }> = {
  CREATED: { label: "Initiated", variant: "outline" },
  AUTHORIZED: { label: "Authorized", variant: "warning" },
  CAPTURED: { label: "Paid", variant: "success" },
  FAILED: { label: "Failed", variant: "destructive" },
  REFUNDED: { label: "Refunded", variant: "outline" },
  PARTIALLY_REFUNDED: { label: "Partially Refunded", variant: "warning" },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const s = PAYMENT_STYLES[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

const B2B_STYLES: Record<B2BStatus, { label: string; variant: "success" | "warning" | "destructive" | "outline" }> = {
  PENDING: { label: "Pending Review", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  REJECTED: { label: "Rejected", variant: "destructive" },
  SUSPENDED: { label: "Suspended", variant: "destructive" },
};

export function B2BStatusBadge({ status }: { status: B2BStatus }) {
  const s = B2B_STYLES[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

const QUOTE_STYLES: Record<QuotationStatus, { label: string; variant: "default" | "success" | "warning" | "destructive" | "outline" | "gradient" }> = {
  REQUESTED: { label: "Requested", variant: "outline" },
  UNDER_REVIEW: { label: "Under Review", variant: "warning" },
  QUOTED: { label: "Quote Ready", variant: "gradient" },
  ACCEPTED: { label: "Accepted", variant: "success" },
  REJECTED: { label: "Declined", variant: "destructive" },
  EXPIRED: { label: "Expired", variant: "outline" },
  CONVERTED: { label: "Ordered", variant: "success" },
};

export function QuotationStatusBadge({ status }: { status: QuotationStatus }) {
  const s = QUOTE_STYLES[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

const SHIPMENT_STYLES: Record<ShipmentStatus, { label: string; variant: "default" | "success" | "warning" | "destructive" | "outline" | "teal" | "navy" }> = {
  PENDING: { label: "Pending", variant: "outline" },
  PICKUP_SCHEDULED: { label: "Pickup Scheduled", variant: "warning" },
  IN_TRANSIT: { label: "In Transit", variant: "navy" },
  OUT_FOR_DELIVERY: { label: "Out for Delivery", variant: "teal" },
  DELIVERED: { label: "Delivered", variant: "success" },
  RTO: { label: "Returned to Origin", variant: "destructive" },
  CANCELLED: { label: "Cancelled", variant: "destructive" },
};

export function ShipmentStatusBadge({ status }: { status: ShipmentStatus }) {
  const s = SHIPMENT_STYLES[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}
