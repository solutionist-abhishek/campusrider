import { z } from "zod";

export const quoteRequestSchema = z.object({
  orderType: z.enum(["PARCEL", "CANTEEN", "OUTSIDE_SHOP"]),
  pickupId: z.string().min(1, { error: "pickupId is required" }),
  dropId: z.string().min(1, { error: "dropId is required" }),
  itemsCount: z.number().int().min(1).max(20),
});

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;
