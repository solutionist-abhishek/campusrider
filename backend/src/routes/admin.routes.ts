import { eq } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  pricingConfig,
  pricingRules,
  rechargePacks,
} from "../db/schema.js";
import {
  requireAuth,
  requireRole,
} from "../middleware/auth.middleware.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole("ADMIN"));

adminRouter.get("/pricing-config", async (_req: Request, res: Response) => {
  const config = await db.query.pricingConfig.findFirst({
    where: eq(pricingConfig.id, 1),
  });
  res.json({ config });
});

const pricingConfigSchema = z.object({
  rainMode: z.boolean().optional(),
  rainSurchargeInr: z.number().int().min(0).optional(),
  extraItemFeeInr: z.number().int().min(0).optional(),
});

adminRouter.patch("/pricing-config", async (req: Request, res: Response) => {
  const parsed = pricingConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid pricing config",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const [config] = await db
    .insert(pricingConfig)
    .values({ id: 1, ...parsed.data, updatedBy: req.user!.userId })
    .onConflictDoUpdate({
      target: pricingConfig.id,
      set: { ...parsed.data, updatedBy: req.user!.userId, updatedAt: new Date() },
    })
    .returning();
  res.json({ config });
});

const routeFareSchema = z.object({
  pickupId: z.string().min(1),
  dropId: z.string().min(1),
  baseFareInr: z.number().int().min(0),
});

adminRouter.put("/pricing-rules", async (req: Request, res: Response) => {
  const parsed = routeFareSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid pricing rule",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const [rule] = await db
    .insert(pricingRules)
    .values(parsed.data)
    .onConflictDoUpdate({
      target: [pricingRules.pickupId, pricingRules.dropId],
      set: { baseFareInr: parsed.data.baseFareInr },
    })
    .returning();
  res.json({ rule });
});

adminRouter.get("/recharge-packs", async (_req: Request, res: Response) => {
  const packs = await db.select().from(rechargePacks);
  res.json({ packs });
});

const rechargePackSchema = z.object({
  priceInr: z.number().int().min(0).optional(),
  discountPct: z.number().int().min(0).max(90).optional(),
  credits: z.number().int().min(1).optional(),
  active: z.boolean().optional(),
});

adminRouter.patch("/recharge-packs/:id", async (req: Request, res: Response) => {
  const parsed = rechargePackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid recharge pack",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const id = req.params.id;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Pack ID is required" });
    return;
  }

  const [pack] = await db
    .update(rechargePacks)
    .set(parsed.data)
    .where(eq(rechargePacks.id, id))
    .returning();
  if (!pack) {
    res.status(404).json({ error: "Recharge pack not found" });
    return;
  }
  res.json({ pack });
});
