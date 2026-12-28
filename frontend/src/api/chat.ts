import { apiFetch } from "./client";

export interface Message {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
}

export interface BillItem {
  id: string;
  itemName: string;
  qty: number;
  unitPriceInr: number;
}

export interface Bill {
  orderId: string;
  subtotalInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  status: "DRAFT" | "SENT" | "APPROVED";
}

export async function fetchThread(orderId: string) {
  return apiFetch<{ messages: Message[]; bill: Bill | null; items: BillItem[] }>(
    `/api/orders/${orderId}/messages`,
  );
}

export function sendMessage(orderId: string, body: string): Promise<{ message: Message }> {
  return apiFetch(`/api/orders/${orderId}/messages`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
}

export function addBillItem(orderId: string, item: { itemName: string; qty: number; unitPriceInr: number }) {
  return apiFetch<{ item: BillItem; bill: Bill }>(`/api/orders/${orderId}/bill/items`, {
    method: "POST",
    body: JSON.stringify(item),
  });
}

export function deleteBillItem(orderId: string, itemId: string): Promise<{ bill: Bill }> {
  return apiFetch(`/api/orders/${orderId}/bill/items/${itemId}`, { method: "DELETE" });
}

export function sendBill(orderId: string) {
  return apiFetch<{ bill: Bill }>(`/api/orders/${orderId}/bill/send`, { method: "POST" });
}

export function approveBill(orderId: string) {
  return apiFetch<{ bill: Bill }>(`/api/orders/${orderId}/bill/approve`, { method: "POST" });
}
