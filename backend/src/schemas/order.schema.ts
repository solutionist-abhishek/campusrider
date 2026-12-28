import { z } from "zod";

export const createOrderSchema = z.object({
  orderType: z.enum(["PARCEL", "CANTEEN", "OUTSIDE_SHOP"]),
  pickupId: z.string().min(1),
  dropId: z.string().min(1),
  itemsCount: z.number().int().min(1).max(20).default(1),
  notes: z.string().max(500).optional(),
});

export const rechargeSchema = z.object({
  packId: z.string().uuid(),
  paymentRef: z.string().min(3).max(100).optional(),
});

export const deliverOrderSchema = z.object({
  otp: z.string().length(4),
});

export type CreateOrderRequest = z.infer<typeof createOrderSchema>;
