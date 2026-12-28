import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "./index.js";
import {
  creditTransactions,
  locations,
  orderBillItems,
  orderBills,
  orders,
  pricingConfig,
  pricingRules,
  rechargePacks,
  riderWallets,
  users,
} from "./schema.js";
import { hashPassword } from "../utils/auth.js";

const campusLocations = [
  { id: "gate", name: "Main Gate", type: "GATE" as const },
  { id: "canteen", name: "Canteen", type: "EATERY" as const },
  { id: "nescafe", name: "Nescafe", type: "EATERY" as const },
  { id: "cafeteria", name: "Cafeteria", type: "EATERY" as const },
  { id: "chenab-canteen", name: "Chenab Canteen", type: "EATERY" as const },
  { id: "tawi", name: "Tawi Hostel", type: "HOSTEL" as const },
  { id: "jhelum", name: "Jhelum Hostel", type: "HOSTEL" as const },
  { id: "jhelum-ext", name: "Jhelum Extension Hostel", type: "HOSTEL" as const },
  { id: "chenab", name: "Chenab Hostel", type: "HOSTEL" as const },
  { id: "indus", name: "Indus Hostel", type: "HOSTEL" as const },
  { id: "mansar", name: "Mansar Hostel", type: "HOSTEL" as const },
  { id: "manasbal", name: "Manasbal Hostel", type: "HOSTEL" as const },
  { id: "girls-hostel", name: "Girls Hostel", type: "HOSTEL" as const },
  { id: "ayaan-shop", name: "Ayaan Shop", type: "OUTSIDE_SHOP" as const },
  { id: "arshad-shop", name: "Arshad Shop", type: "OUTSIDE_SHOP" as const },
];

const hostels = [
  "tawi",
  "jhelum",
  "jhelum-ext",
  "chenab",
  "indus",
  "mansar",
  "manasbal",
  "girls-hostel",
];
const pickupLocations = [
  "gate",
  "canteen",
  "nescafe",
  "cafeteria",
  "chenab-canteen",
  "ayaan-shop",
  "arshad-shop",
];

const fares = pickupLocations.flatMap((pickupId, pickupIndex) =>
  hostels.map((dropId, hostelIndex) => ({
    pickupId,
    dropId,
    baseFareInr:
      pickupId === "gate"
        ? 20 + ((hostelIndex + 1) % 3) * 5
        : pickupId === "ayaan-shop" || pickupId === "arshad-shop"
          ? 30
          : 15 + ((pickupIndex + hostelIndex) % 3) * 5,
  })),
);

await db.insert(locations).values(campusLocations).onConflictDoNothing();
for (const fare of fares) {
  await db.insert(pricingRules).values(fare).onConflictDoUpdate({
    target: [pricingRules.pickupId, pricingRules.dropId],
    set: { baseFareInr: fare.baseFareInr },
  });
}

await db.insert(pricingConfig).values({
  id: 1,
  rainMode: false,
  rainSurchargeInr: 0,
  extraItemFeeInr: 5,
  outsideShopMultiplier: 100,
}).onConflictDoNothing();

await db.insert(rechargePacks).values([
  { name: "Starter 10", credits: 10, priceInr: 100, discountPct: 0, active: true },
  { name: "Popular 25", credits: 25, priceInr: 225, discountPct: 10, active: true },
  { name: "Pro 50", credits: 50, priceInr: 400, discountPct: 20, active: true },
]).onConflictDoNothing();

async function ensureUser(input: {
  email: string;
  name: string;
  password: string;
  role: "USER" | "RIDER" | "ADMIN";
}) {
  const existing = await db.query.users.findFirst({
    where: eq(users.email, input.email),
  });
  if (existing) {
    const [updated] = await db.update(users).set({
      name: input.name,
      passwordHash: hashPassword(input.password),
      role: input.role,
    }).where(eq(users.id, existing.id)).returning();
    return updated!;
  }
  const [created] = await db.insert(users).values({
    email: input.email,
    name: input.name,
    passwordHash: hashPassword(input.password),
    role: input.role,
  }).returning();
  return created!;
}

const student = await ensureUser({
  email: "2023nitsgr777@nitsri.ac.in",
  name: "Demo Student",
  password: "Student123!",
  role: "USER",
});
const rider = await ensureUser({
  email: "2023nitsgr778@nitsri.ac.in",
  name: "Demo Rider",
  password: "Rider123!",
  role: "RIDER",
});

await db.insert(riderWallets).values({
  riderId: rider.id,
  creditsRemaining: 10,
}).onConflictDoUpdate({
  target: riderWallets.riderId,
  set: { creditsRemaining: 10, updatedAt: new Date() },
});

await db.delete(creditTransactions).where(
  eq(creditTransactions.referenceId, "DEMO-SEED"),
);
await db.insert(creditTransactions).values({
  riderId: rider.id,
  deltaCredits: 10,
  reason: "RECHARGE",
  referenceId: "DEMO-SEED",
});

if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  await ensureUser({
    email: process.env.ADMIN_EMAIL.trim().toLowerCase(),
    name: "CampusRider Admin",
    password: process.env.ADMIN_PASSWORD,
    role: "ADMIN",
  });
}

const demoNotes = ["DEMO:PENDING:GATE-PARCEL", "DEMO:ACCEPTED:CANTEEN-BILL"];
const pendingExisting = await db.query.orders.findFirst({
  where: eq(orders.notes, demoNotes[0]!),
});
if (!pendingExisting) {
  await db.insert(orders).values({
    requesterId: student.id,
    riderId: null,
    orderType: "PARCEL",
    pickupId: "gate",
    dropId: "jhelum",
    itemsCount: 1,
    notes: demoNotes[0]!,
    deliveryFeeInr: 20,
    status: "PENDING",
    handoffOtp: "7777",
  });
} else {
  await db.update(orders).set({
    requesterId: student.id,
    riderId: null,
    orderType: "PARCEL",
    pickupId: "gate",
    dropId: "jhelum",
    itemsCount: 1,
    deliveryFeeInr: 20,
    status: "PENDING",
    handoffOtp: "7777",
  }).where(eq(orders.id, pendingExisting.id));
}

let accepted = await db.query.orders.findFirst({
  where: eq(orders.notes, demoNotes[1]!),
});
if (!accepted) {
  const [created] = await db.insert(orders).values({
    requesterId: student.id,
    riderId: rider.id,
    orderType: "CANTEEN",
    pickupId: "canteen",
    dropId: "jhelum",
    itemsCount: 2,
    notes: demoNotes[1]!,
    deliveryFeeInr: 20,
    status: "ACCEPTED",
    handoffOtp: "7788",
  }).returning();
  accepted = created!;
} else {
  await db.update(orders).set({
    requesterId: student.id,
    riderId: rider.id,
    orderType: "CANTEEN",
    pickupId: "canteen",
    dropId: "jhelum",
    itemsCount: 2,
    deliveryFeeInr: 20,
    status: "ACCEPTED",
    handoffOtp: "7788",
  }).where(eq(orders.id, accepted.id));
}

await db.delete(orderBillItems).where(eq(orderBillItems.orderId, accepted.id));
await db.insert(orderBills).values({
  orderId: accepted.id,
  subtotalInr: 130,
  deliveryFeeInr: 20,
  totalInr: 150,
  status: "DRAFT",
}).onConflictDoUpdate({
  target: orderBills.orderId,
  set: {
    subtotalInr: 130,
    deliveryFeeInr: 20,
    totalInr: 150,
    status: "DRAFT",
    updatedAt: new Date(),
  },
});
await db.insert(orderBillItems).values([
  { orderId: accepted.id, itemName: "Tea", qty: 2, unitPriceInr: 25 },
  { orderId: accepted.id, itemName: "Sandwich", qty: 1, unitPriceInr: 80 },
]);

console.log("CampusRider demo seed/reset complete");
