import { z } from "zod";

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1).max(1000),
});

export const addBillItemSchema = z.object({
  itemName: z.string().trim().min(1).max(120),
  qty: z.number().int().min(1).max(50),
  unitPriceInr: z.number().int().min(1).max(5000),
});
