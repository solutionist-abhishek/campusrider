import { and, eq } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db } from "../db/index.js";
import { locations, pricingConfig, pricingRules } from "../db/schema.js";
import { quoteRequestSchema } from "../schemas/quote.schema.js";
import { calculateDeliveryFare } from "../utils/pricing.js";

export const quoteRouter = Router();

quoteRouter.get("/locations", async (_req: Request, res: Response) => {
  const campusLocations = await db.select().from(locations);
  res.json({ locations: campusLocations });
});

quoteRouter.post("/quote", async (req: Request, res: Response) => {
  const parsed = quoteRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid quote request",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const { orderType, pickupId, dropId, itemsCount } = parsed.data;

  const rule = await db.query.pricingRules.findFirst({
    where: and(
      eq(pricingRules.pickupId, pickupId),
      eq(pricingRules.dropId, dropId),
    ),
  });
  if (!rule) {
    res.status(404).json({ error: "Pricing route not found" });
    return;
  }

  const config = await db.query.pricingConfig.findFirst({
    where: eq(pricingConfig.id, 1),
  });
  if (!config) {
    res.status(404).json({ error: "Pricing config not found" });
    return;
  }

  const fare = calculateDeliveryFare({
    baseFareInr: rule.baseFareInr,
    itemsCount,
    extraItemFeeInr: config.extraItemFeeInr,
    rainMode: config.rainMode,
    rainSurchargeInr: config.rainSurchargeInr,
  });

  res.status(200).json({
    orderType,
    pickupId,
    dropId,
    itemsCount,
    breakdown: {
      ...fare,
    },
  });
});
