import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["USER", "RIDER", "ADMIN"]);
export const locationTypeEnum = pgEnum("location_type", [
  "GATE",
  "EATERY",
  "HOSTEL",
  "OUTSIDE_SHOP",
]);
export const orderTypeEnum = pgEnum("order_type", [
  "PARCEL",
  "CANTEEN",
  "OUTSIDE_SHOP",
]);
export const orderStatusEnum = pgEnum("order_status", [
  "PENDING",
  "ACCEPTED",
  "PICKED_UP",
  "BILL_SENT",
  "BILL_APPROVED",
  "DELIVERED",
  "CANCELLED",
]);
export const billStatusEnum = pgEnum("bill_status", [
  "DRAFT",
  "SENT",
  "APPROVED",
]);
export const creditTxReasonEnum = pgEnum("credit_tx_reason", [
  "RECHARGE",
  "ORDER_ACCEPT",
  "REFUND",
  "ADMIN_ADJUST",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("USER"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const locations = pgTable("locations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: locationTypeEnum("type").notNull(),
});

export const pricingRules = pgTable(
  "pricing_rules",
  {
    pickupId: text("pickup_id").notNull().references(() => locations.id),
    dropId: text("drop_id").notNull().references(() => locations.id),
    baseFareInr: integer("base_fare_inr").notNull(),
  },
  (table) => [primaryKey({ columns: [table.pickupId, table.dropId] })],
);

export const pricingConfig = pgTable("pricing_config", {
  id: integer("id").primaryKey(),
  rainMode: boolean("rain_mode").notNull().default(false),
  rainSurchargeInr: integer("rain_surcharge_inr").notNull().default(0),
  extraItemFeeInr: integer("extra_item_fee_inr").notNull().default(5),
  outsideShopMultiplier: integer("outside_shop_multiplier").notNull().default(100),
  updatedBy: uuid("updated_by").references(() => users.id),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const rechargePacks = pgTable("recharge_packs", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  credits: integer("credits").notNull(),
  priceInr: integer("price_inr").notNull(),
  discountPct: integer("discount_pct").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const riderWallets = pgTable("rider_wallets", {
  riderId: uuid("rider_id").primaryKey().references(() => users.id),
  creditsRemaining: integer("credits_remaining").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const creditTransactions = pgTable("credit_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  riderId: uuid("rider_id").notNull().references(() => users.id),
  deltaCredits: integer("delta_credits").notNull(),
  reason: creditTxReasonEnum("reason").notNull(),
  referenceId: text("reference_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  requesterId: uuid("requester_id").notNull().references(() => users.id),
  riderId: uuid("rider_id").references(() => users.id),
  orderType: orderTypeEnum("order_type").notNull(),
  pickupId: text("pickup_id").notNull().references(() => locations.id),
  dropId: text("drop_id").notNull().references(() => locations.id),
  itemsCount: integer("items_count").notNull().default(1),
  notes: text("notes"),
  deliveryFeeInr: integer("delivery_fee_inr").notNull(),
  status: orderStatusEnum("status").notNull().default("PENDING"),
  handoffOtp: text("handoff_otp").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const orderMessages = pgTable("order_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  senderId: uuid("sender_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const orderBillItems = pgTable("order_bill_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  itemName: text("item_name").notNull(),
  qty: integer("qty").notNull(),
  unitPriceInr: integer("unit_price_inr").notNull(),
});

export const orderBills = pgTable("order_bills", {
  orderId: uuid("order_id")
    .primaryKey()
    .references(() => orders.id, { onDelete: "cascade" }),
  subtotalInr: integer("subtotal_inr").notNull().default(0),
  deliveryFeeInr: integer("delivery_fee_inr").notNull(),
  totalInr: integer("total_inr").notNull(),
  status: billStatusEnum("status").notNull().default("DRAFT"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const promoDiscountTypeEnum = pgEnum("promo_discount_type", [
  "PERCENT",
  "FLAT_INR",
]);

export const promoAppliesToEnum = pgEnum("promo_applies_to", [
  "DELIVERY",
  "RECHARGE",
]);

export const promoCodes = pgTable("promo_codes", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  discountType: promoDiscountTypeEnum("discount_type").notNull(),
  value: integer("value").notNull(),
  appliesTo: promoAppliesToEnum("applies_to").notNull(),
  active: boolean("active").notNull().default(true),
  expiresAt: timestamp("expires_at"),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  adminId: uuid("admin_id").notNull().references(() => users.id),
  action: text("action").notNull(),
  beforeJson: text("before_json"),
  afterJson: text("after_json"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
