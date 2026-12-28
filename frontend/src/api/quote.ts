export type OrderType =
  | "PARCEL"
  | "CANTEEN"
  | "OUTSIDE_SHOP";

export interface CampusLocation {
  id: string;
  name: string;
  type: "GATE" | "EATERY" | "HOSTEL" | "OUTSIDE_SHOP";
}

export interface QuoteResponse {
  orderType: OrderType;
  pickupId: string;
  dropId: string;
  itemsCount: number;
  breakdown: {
    baseFareInr: number;
    extraItemsFeeInr: number;
    totalFareInr: number;
  };
}

export async function fetchLocations(): Promise<CampusLocation[]> {
  const res = await fetch("/api/locations");
  if (!res.ok) throw new Error("Failed to load campus locations");
  const data = (await res.json()) as { locations: CampusLocation[] };
  return data.locations;
}

export async function fetchQuote(payload: {
  orderType: OrderType;
  pickupId: string;
  dropId: string;
  itemsCount: number;
}): Promise<QuoteResponse> {
  const res = await fetch("/api/quote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error ?? "Could not calculate quote");
  }

  return data as QuoteResponse;
}
