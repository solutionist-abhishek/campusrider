export type LocationType = "GATE" | "EATERY" | "HOSTEL" | "OUTSIDE_SHOP";

export interface CampusLocation {
  id: string;
  name: string;
  type: LocationType;
}

export const LOCATIONS: CampusLocation[] = [
  { id: "gate", name: "Main Gate", type: "GATE" },
  { id: "canteen", name: "Canteen", type: "EATERY" },
  { id: "nescafe", name: "Nescafe", type: "EATERY" },
  { id: "cafeteria", name: "Cafeteria", type: "EATERY" },
  { id: "chenab-canteen", name: "Chenab Canteen", type: "EATERY" },
  { id: "tawi", name: "Tawi Hostel", type: "HOSTEL" },
  { id: "jhelum", name: "Jhelum Hostel", type: "HOSTEL" },
  { id: "jhelum-ext", name: "Jhelum Extension Hostel", type: "HOSTEL" },
  { id: "chenab", name: "Chenab Hostel", type: "HOSTEL" },
  { id: "indus", name: "Indus Hostel", type: "HOSTEL" },
  { id: "mansar", name: "Mansar Hostel", type: "HOSTEL" },
  { id: "manasbal", name: "Manasbal Hostel", type: "HOSTEL" },
  { id: "girls-hostel", name: "Girls Hostel", type: "HOSTEL" },
  { id: "ayaan-shop", name: "Ayaan Shop", type: "OUTSIDE_SHOP" },
  { id: "arshad-shop", name: "Arshad Shop", type: "OUTSIDE_SHOP" },
];

export const BASE_FARES: Record<string, number> = {
  "gate->jhelum": 20,
  "gate->tawi": 25,
  "gate->chenab": 20,
  "canteen->jhelum": 15,
  "nescafe->jhelum": 15,
  "ayaan-shop->jhelum": 30,
  "arshad-shop->jhelum": 30,
};

export const EXTRA_ITEM_FEE_INR = 5;
export const DEFAULT_BASE_FARE_INR = 20;
