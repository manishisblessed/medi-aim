import "server-only";

/**
 * Modular shipping provider architecture.
 * Shiprocket is the default implementation; any courier aggregator can be
 * plugged in by implementing ShippingProvider and switching getShippingProvider().
 */

export interface ServiceabilityResult {
  serviceable: boolean;
  etd?: string; // estimated delivery, human readable
  couriers?: { name: string; rate: number; etd: string }[];
}

export interface CreateShipmentInput {
  orderNumber: string;
  orderDate: string;
  pickupLocation: string;
  billing: {
    name: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  items: { name: string; sku: string; units: number; sellingPrice: number }[];
  paymentMethod: "Prepaid" | "COD";
  subTotal: number; // rupees
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface CreateShipmentResult {
  providerOrderId: string;
  providerShipmentId: string;
  awbCode?: string;
  courierName?: string;
  labelUrl?: string;
}

export interface TrackingResult {
  status: string;
  events: { date: string; activity: string; location: string }[];
}

export interface ShippingProvider {
  readonly name: string;
  isConfigured(): boolean;
  checkServiceability(
    pickupPincode: string,
    deliveryPincode: string,
    codAmount?: number
  ): Promise<ServiceabilityResult>;
  createShipment(input: CreateShipmentInput): Promise<CreateShipmentResult>;
  track(awbCode: string): Promise<TrackingResult>;
  cancelShipment(awbCode: string): Promise<boolean>;
}

export const ORIGIN_PINCODE = process.env.STORE_PICKUP_PINCODE ?? "110001";
