import { apiFetch } from "./client";

export type OrderType = "PARCEL" | "CANTEEN" | "OUTSIDE_SHOP";

export interface CampusLocation {
  id: string;
  name: string;
  type: "GATE" | "EATERY" | "HOSTEL" | "OUTSIDE_SHOP";
}

export interface QuotePayload {
  orderType: OrderType;
  pickupId: string;
  dropId: string;
  itemsCount: number;
}

export interface QuoteResponse {
  breakdown: {
    baseFareInr: number;
    extraItemsFeeInr: number;
    rainSurchargeInr: number;
    totalFareInr: number;
  };
}

export interface Order {
  id: string;
  requesterId: string;
  riderId: string | null;
  orderType: OrderType;
  pickupId: string;
  dropId: string;
  itemsCount: number;
  notes: string | null;
  deliveryFeeInr: number;
  status: string;
  handoffOtp?: string;
  createdAt: string;
}

export function fetchLocations(): Promise<CampusLocation[]> {
  return apiFetch<{ locations: CampusLocation[] }>("/api/locations")
    .then((data) => data.locations);
}

export function fetchQuote(payload: QuotePayload): Promise<QuoteResponse> {
  return apiFetch<QuoteResponse>("/api/quote", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createOrder(payload: QuotePayload & { notes?: string }): Promise<Order> {
  return apiFetch<{ order: Order }>("/api/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((data) => data.order);
}

export function listOrders(): Promise<Order[]> {
  return apiFetch<{ orders: Order[] }>("/api/orders")
    .then((data) => data.orders);
}

export function getOrder(id: string): Promise<Order> {
  return apiFetch<{ order: Order }>(`/api/orders/${id}`)
    .then((data) => data.order);
}

export function acceptOrder(id: string): Promise<Order> {
  return apiFetch<{ order: Order }>(`/api/orders/${id}/accept`, { method: "POST" })
    .then((data) => data.order);
}

export function pickupOrder(id: string): Promise<Order> {
  return apiFetch<{ order: Order }>(`/api/orders/${id}/pickup`, { method: "POST" })
    .then((data) => data.order);
}

export function deliverOrder(id: string, otp: string): Promise<Order> {
  return apiFetch<{ order: Order }>(`/api/orders/${id}/deliver`, {
    method: "POST",
    body: JSON.stringify({ otp }),
  }).then((data) => data.order);
}
