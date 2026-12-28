import { and, asc, eq, sql } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  orderBillItems,
  orderBills,
  orderMessages,
  orders,
} from "../db/schema.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  addBillItemSchema,
  sendMessageSchema,
} from "../schemas/chat.schema.js";
import { calculateBillTotal } from "../utils/pricing.js";

export const chatRouter = Router();

chatRouter.use(requireAuth);

async function loadAccessibleOrder(
  orderId: string,
  req: Request,
  res: Response,
) {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
  });
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return null;
  }

  const user = req.user!;
  if (
    user.role !== "ADMIN" &&
    order.requesterId !== user.userId &&
    order.riderId !== user.userId
  ) {
    res.status(403).json({ error: "Forbidden" });
    return null;
  }
  return order;
}

async function recomputeBill(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], orderId: string, deliveryFeeInr: number) {
  const items = await tx
    .select({
      qty: orderBillItems.qty,
      unitPriceInr: orderBillItems.unitPriceInr,
    })
    .from(orderBillItems)
    .where(eq(orderBillItems.orderId, orderId));
  const billTotal = calculateBillTotal(items, deliveryFeeInr);
  const [bill] = await tx
    .update(orderBills)
    .set({
      subtotalInr: billTotal.subtotalInr,
      totalInr: billTotal.totalInr,
      updatedAt: new Date(),
    })
    .where(eq(orderBills.orderId, orderId))
    .returning();
  return bill;
}

chatRouter.get("/orders/:id/messages", async (req: Request, res: Response) => {
  const orderId = req.params.id;
  if (typeof orderId !== "string") {
    res.status(400).json({ error: "Order ID is required" });
    return;
  }
  const order = await loadAccessibleOrder(orderId, req, res);
  if (!order) return;

  const [messages, bill, items] = await Promise.all([
    db
      .select()
      .from(orderMessages)
      .where(eq(orderMessages.orderId, orderId))
      .orderBy(asc(orderMessages.createdAt)),
    db.query.orderBills.findFirst({
      where: eq(orderBills.orderId, orderId),
    }),
    db
      .select()
      .from(orderBillItems)
      .where(eq(orderBillItems.orderId, orderId)),
  ]);

  res.json({ messages, bill: bill ?? null, items });
});

chatRouter.post("/orders/:id/messages", async (req: Request, res: Response) => {
  const orderId = req.params.id;
  if (typeof orderId !== "string") {
    res.status(400).json({ error: "Order ID is required" });
    return;
  }
  const order = await loadAccessibleOrder(orderId, req, res);
  if (!order) return;

  const parsed = sendMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid message",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const [message] = await db
    .insert(orderMessages)
    .values({
      orderId,
      senderId: req.user!.userId,
      body: parsed.data.body,
    })
    .returning();
  res.status(201).json({ message });
});

chatRouter.post("/orders/:id/bill/items", async (req: Request, res: Response) => {
  const orderId = req.params.id;
  if (typeof orderId !== "string") {
    res.status(400).json({ error: "Order ID is required" });
    return;
  }
  const order = await loadAccessibleOrder(orderId, req, res);
  if (!order) return;

  if (order.riderId !== req.user!.userId) {
    res.status(403).json({ error: "Only the assigned rider can edit the bill" });
    return;
  }
  if (order.orderType !== "CANTEEN" && order.orderType !== "OUTSIDE_SHOP") {
    res.status(400).json({ error: "Bill items are only allowed for chat-billed orders" });
    return;
  }

  const bill = await db.query.orderBills.findFirst({
    where: eq(orderBills.orderId, orderId),
  });
  if (!bill) {
    res.status(404).json({ error: "Order bill not found" });
    return;
  }
  if (bill.status !== "DRAFT") {
    res.status(409).json({ error: "Bill is no longer in DRAFT status" });
    return;
  }

  const parsed = addBillItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid bill item",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [item] = await tx
      .insert(orderBillItems)
      .values({
        orderId,
        itemName: parsed.data.itemName,
        qty: parsed.data.qty,
        unitPriceInr: parsed.data.unitPriceInr,
      })
      .returning();
    const updatedBill = await recomputeBill(tx, orderId, order.deliveryFeeInr);
    return { item, bill: updatedBill };
  });
  res.status(201).json(result);
});

chatRouter.delete("/orders/:id/bill/items/:itemId", async (req: Request, res: Response) => {
  const orderId = req.params.id;
  const itemId = req.params.itemId;
  if (typeof orderId !== "string" || typeof itemId !== "string") {
    res.status(400).json({ error: "Order ID and item ID are required" });
    return;
  }
  const order = await loadAccessibleOrder(orderId, req, res);
  if (!order) return;

  if (order.riderId !== req.user!.userId) {
    res.status(403).json({ error: "Only the assigned rider can edit the bill" });
    return;
  }
  const bill = await db.query.orderBills.findFirst({
    where: eq(orderBills.orderId, orderId),
  });
  if (!bill) {
    res.status(404).json({ error: "Order bill not found" });
    return;
  }
  if (bill.status !== "DRAFT") {
    res.status(409).json({ error: "Bill is no longer in DRAFT status" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(orderBillItems)
      .where(and(
        eq(orderBillItems.orderId, orderId),
        eq(orderBillItems.id, itemId),
      ))
      .returning();
    if (!deleted) return null;
    const updatedBill = await recomputeBill(tx, orderId, order.deliveryFeeInr);
    return updatedBill;
  });
  if (!result) {
    res.status(404).json({ error: "Bill item not found" });
    return;
  }
  res.json({ bill: result });
});

chatRouter.post("/orders/:id/bill/send", async (req: Request, res: Response) => {
  const orderId = req.params.id;
  if (typeof orderId !== "string") {
    res.status(400).json({ error: "Order ID is required" });
    return;
  }
  const order = await loadAccessibleOrder(orderId, req, res);
  if (!order) return;
  if (order.riderId !== req.user!.userId) {
    res.status(403).json({ error: "Only the assigned rider can send the bill" });
    return;
  }
  if (order.orderType !== "CANTEEN" && order.orderType !== "OUTSIDE_SHOP") {
    res.status(400).json({ error: "Bill sending is only allowed for chat-billed orders" });
    return;
  }

  const bill = await db.query.orderBills.findFirst({
    where: eq(orderBills.orderId, orderId),
  });
  if (!bill) {
    res.status(404).json({ error: "Order bill not found" });
    return;
  }
  if (bill.status !== "DRAFT") {
    res.status(409).json({ error: "Bill is no longer in DRAFT status" });
    return;
  }
  const items = await db
    .select()
    .from(orderBillItems)
    .where(eq(orderBillItems.orderId, orderId));
  if (items.length === 0) {
    res.status(400).json({ error: "Bill must contain at least one item" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const billTotal = calculateBillTotal(items, order.deliveryFeeInr);
    const [updatedBill] = await tx
      .update(orderBills)
      .set({
        subtotalInr: billTotal.subtotalInr,
        totalInr: billTotal.totalInr,
        status: "SENT",
        updatedAt: new Date(),
      })
      .where(eq(orderBills.orderId, orderId))
      .returning();
    const [updatedOrder] = await tx
      .update(orders)
      .set({ status: "BILL_SENT" })
      .where(eq(orders.id, orderId))
      .returning();

    await tx.insert(orderMessages).values({
      orderId,
      senderId: req.user!.userId,
      body:
        `Bill sent — Items subtotal: ₹${billTotal.subtotalInr}; ` +
        `Delivery fee: ₹${order.deliveryFeeInr}; ` +
        `Total payable: ₹${billTotal.totalInr} INR`,
    });
    return { bill: updatedBill, order: updatedOrder };
  });
  res.json(result);
});

chatRouter.post("/orders/:id/bill/approve", async (req: Request, res: Response) => {
  const orderId = req.params.id;
  if (typeof orderId !== "string") {
    res.status(400).json({ error: "Order ID is required" });
    return;
  }
  const order = await loadAccessibleOrder(orderId, req, res);
  if (!order) return;
  if (order.requesterId !== req.user!.userId) {
    res.status(403).json({ error: "Only the requester can approve the bill" });
    return;
  }

  const bill = await db.query.orderBills.findFirst({
    where: eq(orderBills.orderId, orderId),
  });
  if (!bill) {
    res.status(404).json({ error: "Order bill not found" });
    return;
  }
  if (bill.status !== "SENT") {
    res.status(409).json({ error: "Bill is not in SENT status" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [updatedBill] = await tx
      .update(orderBills)
      .set({ status: "APPROVED", updatedAt: new Date() })
      .where(eq(orderBills.orderId, orderId))
      .returning();
    const [updatedOrder] = await tx
      .update(orders)
      .set({ status: "BILL_APPROVED" })
      .where(eq(orders.id, orderId))
      .returning();
    await tx.insert(orderMessages).values({
      orderId,
      senderId: req.user!.userId,
      body: "Bill approved.",
    });
    return { bill: updatedBill, order: updatedOrder };
  });
  res.json(result);
});
