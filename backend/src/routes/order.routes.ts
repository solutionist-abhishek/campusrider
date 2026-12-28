import { randomInt } from "node:crypto";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  creditTransactions,
  orderBills,
  orders,
  pricingConfig,
  pricingRules,
  riderWallets,
} from "../db/schema.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  createOrderSchema,
  deliverOrderSchema,
} from "../schemas/order.schema.js";
import { calculateDeliveryFare } from "../utils/pricing.js";

export const orderRouter = Router();

orderRouter.use(requireAuth);

orderRouter.post("/", async (req: Request, res: Response) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid order request",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const { orderType, pickupId, dropId, itemsCount, notes } = parsed.data;
  if (pickupId === dropId) {
    res.status(400).json({ error: "Pickup and drop locations must differ" });
    return;
  }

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
  const deliveryFeeInr = fare.totalFareInr;
  const handoffOtp = String(randomInt(1000, 10000));

  const created = await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(orders)
      .values({
        requesterId: req.user!.userId,
        orderType,
        pickupId,
        dropId,
        itemsCount,
        notes,
        deliveryFeeInr,
        status: "PENDING",
        handoffOtp,
      })
      .returning();

    if (!order) throw new Error("ORDER_CREATE_FAILED");

    if (orderType === "CANTEEN" || orderType === "OUTSIDE_SHOP") {
      await tx.insert(orderBills).values({
        orderId: order.id,
        subtotalInr: 0,
        deliveryFeeInr,
        totalInr: deliveryFeeInr,
        status: "DRAFT",
      });
    }
    return order;
  });

  res.status(201).json({ order: created });
});

orderRouter.get("/", async (req: Request, res: Response) => {
  const recentOrders = db
    .select()
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(100);

  if (req.user!.role === "ADMIN") {
    res.json({ orders: await recentOrders });
    return;
  }

  const userId = req.user!.userId;
  const visibleOrders = await db
    .select()
    .from(orders)
    .where(or(
      eq(orders.requesterId, userId),
      eq(orders.riderId, userId),
      eq(orders.status, "PENDING"),
    ))
    .orderBy(desc(orders.createdAt))
    .limit(100);
  res.json({ orders: visibleOrders });
});

orderRouter.get("/:id", async (req: Request, res: Response) => {
  const id = req.params.id;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Order ID is required" });
    return;
  }

  const order = await db.query.orders.findFirst({
    where: eq(orders.id, id),
  });
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const user = req.user!;
  const isRequester = order.requesterId === user.userId;
  const isAssignedRider = order.riderId === user.userId;
  if (user.role !== "ADMIN" && !isRequester && !isAssignedRider) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const safeOrder = { ...order };
  if (!isRequester && user.role !== "ADMIN") {
    delete (safeOrder as { handoffOtp?: string }).handoffOtp;
  }
  res.json({ order: safeOrder });
});

orderRouter.post("/:id/accept", async (req: Request, res: Response) => {
  if (req.user!.role !== "RIDER") {
    res.status(403).json({ error: "Only riders can accept orders" });
    return;
  }

  const id = req.params.id;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Order ID is required" });
    return;
  }

  try {
    const order = await db.transaction(async (tx) => {
      const [wallet] = await tx
        .update(riderWallets)
        .set({
          creditsRemaining: sql`${riderWallets.creditsRemaining} - 1`,
          updatedAt: new Date(),
        })
        .where(and(
          eq(riderWallets.riderId, req.user!.userId),
          sql`${riderWallets.creditsRemaining} > 0`,
        ))
        .returning();
      if (!wallet) throw new Error("INSUFFICIENT_CREDITS");

      const [acceptedOrder] = await tx
        .update(orders)
        .set({ riderId: req.user!.userId, status: "ACCEPTED" })
        .where(and(
          eq(orders.id, id),
          eq(orders.status, "PENDING"),
        ))
        .returning();
      if (!acceptedOrder) throw new Error("ORDER_UNAVAILABLE");

      await tx.insert(creditTransactions).values({
        riderId: req.user!.userId,
        deltaCredits: -1,
        reason: "ORDER_ACCEPT",
        referenceId: acceptedOrder.id,
      });
      return acceptedOrder;
    });
    res.json({ order });
  } catch (error) {
    if (error instanceof Error && error.message === "INSUFFICIENT_CREDITS") {
      res.status(409).json({ error: "Insufficient delivery credits" });
      return;
    }
    if (error instanceof Error && error.message === "ORDER_UNAVAILABLE") {
      res.status(409).json({ error: "Order already taken or unavailable" });
      return;
    }
    throw error;
  }
});

orderRouter.post("/:id/pickup", async (req: Request, res: Response) => {
  const id = req.params.id;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Order ID is required" });
    return;
  }

  const [order] = await db
    .update(orders)
    .set({ status: "PICKED_UP" })
    .where(and(
      eq(orders.id, id),
      eq(orders.riderId, req.user!.userId),
      eq(orders.status, "ACCEPTED"),
    ))
    .returning();
  if (!order) {
    const existing = await db.query.orders.findFirst({
      where: eq(orders.id, id),
    });
    if (!existing) {
      res.status(404).json({ error: "Order not found" });
    } else if (existing.riderId !== req.user!.userId) {
      res.status(403).json({ error: "Only the assigned rider can update this order" });
    } else {
      res.status(409).json({ error: "Order is not in ACCEPTED status" });
    }
    return;
  }
  res.json({ order });
});

orderRouter.post("/:id/deliver", async (req: Request, res: Response) => {
  const parsed = deliverOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid delivery request",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const id = req.params.id;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Order ID is required" });
    return;
  }
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, id),
  });
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (order.riderId !== req.user!.userId) {
    res.status(403).json({ error: "Only the assigned rider can update this order" });
    return;
  }
  const deliverable =
    order.status === "PICKED_UP" ||
    (order.status === "BILL_APPROVED" &&
      (order.orderType === "CANTEEN" || order.orderType === "OUTSIDE_SHOP"));
  if (!deliverable) {
    res.status(409).json({ error: "Order is not ready for delivery" });
    return;
  }
  if (parsed.data.otp !== order.handoffOtp) {
    res.status(400).json({ error: "Invalid handoff OTP" });
    return;
  }

  const [updated] = await db
    .update(orders)
    .set({ status: "DELIVERED" })
    .where(eq(orders.id, id))
    .returning();
  res.json({ order: updated });
});
