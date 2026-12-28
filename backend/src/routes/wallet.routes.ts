import { desc, eq, sql } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  creditTransactions,
  rechargePacks,
  riderWallets,
} from "../db/schema.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { rechargeSchema } from "../schemas/order.schema.js";

export const walletRouter = Router();

walletRouter.use(requireAuth);

walletRouter.get("/packs", async (_req: Request, res: Response) => {
  const packs = await db
    .select()
    .from(rechargePacks)
    .where(eq(rechargePacks.active, true));
  res.json({ packs });
});

walletRouter.get("/me", async (req: Request, res: Response) => {
  const riderId = req.user!.userId;
  const wallet = await db.query.riderWallets.findFirst({
    where: eq(riderWallets.riderId, riderId),
  });
  const transactions = await db
    .select()
    .from(creditTransactions)
    .where(eq(creditTransactions.riderId, riderId))
    .orderBy(desc(creditTransactions.createdAt))
    .limit(20);

  res.json({
    wallet: wallet ?? { riderId, creditsRemaining: 0 },
    transactions,
  });
});

walletRouter.post("/recharge", async (req: Request, res: Response) => {
  const parsed = rechargeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid recharge request",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const riderId = req.user!.userId;
  const result = await db.transaction(async (tx) => {
    const pack = await tx.query.rechargePacks.findFirst({
      where: (packs, { and, eq: equals }) =>
        and(equals(packs.id, parsed.data.packId), equals(packs.active, true)),
    });
    if (!pack) return null;

    const [wallet] = await tx
      .insert(riderWallets)
      .values({ riderId, creditsRemaining: pack.credits })
      .onConflictDoUpdate({
        target: riderWallets.riderId,
        set: {
          creditsRemaining: sql`${riderWallets.creditsRemaining} + ${pack.credits}`,
          updatedAt: new Date(),
        },
      })
      .returning();

    await tx.insert(creditTransactions).values({
      riderId,
      deltaCredits: pack.credits,
      reason: "RECHARGE",
      referenceId: parsed.data.paymentRef ?? pack.id,
    });

    return wallet;
  });

  if (!result) {
    res.status(404).json({ error: "Recharge pack not found" });
    return;
  }
  res.status(200).json({ wallet: result });
});
