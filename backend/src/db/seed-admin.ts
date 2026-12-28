import "dotenv/config";
import { eq } from "drizzle-orm";
import { hashPassword } from "../utils/auth.js";
import { db } from "./index.js";
import { users } from "./schema.js";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !password) {
  throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required");
}

const existing = await db.query.users.findFirst({
  where: eq(users.email, email),
});

if (existing) {
  await db.update(users).set({ role: "ADMIN" }).where(eq(users.id, existing.id));
  console.log(`Updated admin account: ${email}`);
} else {
  await db.insert(users).values({
    email,
    name: "CampusRider Admin",
    passwordHash: await hashPassword(password),
    role: "ADMIN",
  });
  console.log(`Seeded admin account: ${email}`);
}
