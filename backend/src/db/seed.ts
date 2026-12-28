import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "./index.js";
import { locations, pricingRules, pricingConfig, rechargePacks, users } from "./schema.js";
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

const fares = [
  { pickupId: "gate", dropId: "jhelum", baseFareInr: 20 },
  { pickupId: "gate", dropId: "tawi", baseFareInr: 25 },
  { pickupId: "gate", dropId: "chenab", baseFareInr: 20 },
  { pickupId: "canteen", dropId: "jhelum", baseFareInr: 15 },
  { pickupId: "nescafe", dropId: "jhelum", baseFareInr: 15 },
  { pickupId: "ayaan-shop", dropId: "jhelum", baseFareInr: 30 },
  { pickupId: "arshad-shop", dropId: "jhelum", baseFareInr: 30 },
];

await db.insert(locations).values(campusLocations).onConflictDoNothing();
await db.insert(pricingRules).values(fares).onConflictDoNothing();
await db.insert(pricingConfig).values({ id: 1 }).onConflictDoNothing();
await db.insert(rechargePacks).values([
  { name: "Starter 10", credits: 10, priceInr: 100, discountPct: 0, active: true },
  { name: "Popular 25", credits: 25, priceInr: 225, discountPct: 10, active: true },
  { name: "Pro 50", credits: 50, priceInr: 400, discountPct: 20, active: true },
]).onConflictDoNothing();

await db.insert(users).values({
  email: "student@campusrider.local",
  name: "Slice 2A Student",
  passwordHash: hashPassword("Student123!"),
  role: "USER",
}).onConflictDoNothing();

const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD;
if (adminEmail && adminPassword) {
  const existingAdmin = await db.query.users.findFirst({
    where: eq(users.email, adminEmail),
  });
  if (existingAdmin) {
    await db.update(users).set({
      name: "CampusRider Admin",
      passwordHash: hashPassword(adminPassword),
      role: "ADMIN",
    }).where(eq(users.id, existingAdmin.id));
  } else {
    await db.insert(users).values({
      email: adminEmail,
      name: "CampusRider Admin",
      passwordHash: hashPassword(adminPassword),
      role: "ADMIN",
    });
  }
}

console.log(`Seeded ${campusLocations.length} locations and ${fares.length} pricing rules`);
