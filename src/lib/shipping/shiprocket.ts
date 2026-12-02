import "server-only";
import type {
  ShippingProvider,
  ServiceabilityResult,
  CreateShipmentInput,
  CreateShipmentResult,
  TrackingResult,
} from "./provider";

const BASE = "https://apiv2.shiprocket.in/v1/external";

/**
 * Shiprocket implementation. Credentials come from env only — never hardcoded.
 * Auth tokens are cached in-memory for ~9 days (Shiprocket tokens last 10).
 */
class ShiprocketProvider implements ShippingProvider {
  readonly name = "shiprocket";
  private token: string | null = null;
  private tokenExpiry = 0;

  isConfigured(): boolean {
    return !!(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD);
  }

  private async getToken(): Promise<string> {
    if (this.token && Date.now() < this.tokenExpiry) return this.token;
    const res = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: process.env.SHIPROCKET_EMAIL,
        password: process.env.SHIPROCKET_PASSWORD,
      }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Shiprocket auth failed: ${res.status}`);
    const data = (await res.json()) as { token: string };
    this.token = data.token;
    this.tokenExpiry = Date.now() + 9 * 24 * 60 * 60 * 1000;
    return this.token;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const token = await this.getToken();
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Shiprocket ${path} failed (${res.status}): ${text.slice(0, 300)}`);
    }
    return res.json() as Promise<T>;
  }

  async checkServiceability(
    pickupPincode: string,
    deliveryPincode: string,
    codAmount?: number
  ): Promise<ServiceabilityResult> {
    interface Resp {
      data?: {
        available_courier_companies?: {
          courier_name: string;
          rate: number;
          etd: string;
        }[];
      };
    }
    const cod = codAmount ? `&cod=1&declared_value=${codAmount}` : "&cod=0";
    const data = await this.request<Resp>(
      `/courier/serviceability/?pickup_postcode=${pickupPincode}&delivery_postcode=${deliveryPincode}&weight=0.5${cod}`
    );
    const couriers = data.data?.available_courier_companies ?? [];
    return {
      serviceable: couriers.length > 0,
      etd: couriers[0]?.etd,
      couriers: couriers.slice(0, 5).map((c) => ({
        name: c.courier_name,
        rate: c.rate,
        etd: c.etd,
      })),
    };
  }

  async createShipment(input: CreateShipmentInput): Promise<CreateShipmentResult> {
    interface Resp {
      order_id: number;
      shipment_id: number;
      awb_code?: string;
      courier_name?: string;
      label_url?: string;
    }
    const data = await this.request<Resp>(`/orders/create/adhoc`, {
      method: "POST",
      body: JSON.stringify({
        order_id: input.orderNumber,
        order_date: input.orderDate,
        pickup_location: input.pickupLocation,
        billing_customer_name: input.billing.name,
        billing_last_name: "",
        billing_address: input.billing.address,
        billing_city: input.billing.city,
        billing_pincode: input.billing.pincode,
        billing_state: input.billing.state,
        billing_country: input.billing.country,
        billing_email: "",
        billing_phone: input.billing.phone,
        shipping_is_billing: true,
        order_items: input.items.map((i) => ({
          name: i.name,
          sku: i.sku,
          units: i.units,
          selling_price: i.sellingPrice,
        })),
        payment_method: input.paymentMethod,
        sub_total: input.subTotal,
        length: input.lengthCm,
        breadth: input.widthCm,
        height: input.heightCm,
        weight: input.weightKg,
      }),
    });
    return {
      providerOrderId: String(data.order_id),
      providerShipmentId: String(data.shipment_id),
      awbCode: data.awb_code,
      courierName: data.courier_name,
      labelUrl: data.label_url,
    };
  }

  async track(awbCode: string): Promise<TrackingResult> {
    interface Resp {
      tracking_data?: {
        shipment_status?: number;
        shipment_track_activities?: { date: string; activity: string; location: string }[];
      };
    }
    const data = await this.request<Resp>(`/courier/track/awb/${awbCode}`);
    return {
      status: String(data.tracking_data?.shipment_status ?? "unknown"),
      events: (data.tracking_data?.shipment_track_activities ?? []).map((e) => ({
        date: e.date,
        activity: e.activity,
        location: e.location,
      })),
    };
  }

  async cancelShipment(awbCode: string): Promise<boolean> {
    await this.request(`/orders/cancel/shipment/awbs`, {
      method: "POST",
      body: JSON.stringify({ awbs: [awbCode] }),
    });
    return true;
  }
}

let provider: ShippingProvider | null = null;

export function getShippingProvider(): ShippingProvider {
  if (!provider) provider = new ShiprocketProvider();
  return provider;
}
