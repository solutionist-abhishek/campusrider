import { eq } from "drizzle-orm";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  hashPassword,
  signSession,
  verifyPassword,
} from "../utils/auth.js";
import { isCollegeEmail } from "../utils/pricing.js";

export const authRouter = Router();

const collegeEmailError = "Use your college email (e.g., 2023nitsgr777@nitsri.ac.in)";

const registerSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
});

function setSessionCookie(res: Response, token: string): void {
  res.setHeader(
    "Set-Cookie",
    `session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 60 * 60}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
}

authRouter.post("/register", async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid registration",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  if (!isCollegeEmail(email)) {
    res.status(400).json({ error: collegeEmailError });
    return;
  }

  const existing = await db.query.users.findFirst({
    where: eq(users.email, email),
  });
  if (existing) {
    res.status(409).json({ error: "Email already exists" });
    return;
  }

  const [user] = await db
    .insert(users)
    .values({
      name: parsed.data.name,
      email,
      passwordHash: hashPassword(parsed.data.password),
      role: "USER",
    })
    .returning();

  if (!user) {
    res.status(500).json({ error: "Could not create user" });
    return;
  }

  setSessionCookie(
    res,
    signSession({ userId: user.id, role: "USER" }),
  );
  res.status(201).json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

authRouter.post("/login", async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid login",
      details: z.flattenError(parsed.error),
    });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const user = await db.query.users.findFirst({
    where: eq(users.email, email),
  });
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }
  if (user.role !== "ADMIN" && !isCollegeEmail(email)) {
    res.status(400).json({ error: collegeEmailError });
    return;
  }

  setSessionCookie(
    res,
    signSession({ userId: user.id, role: user.role }),
  );
  res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

authRouter.post("/logout", (_req: Request, res: Response) => {
  res.setHeader(
    "Set-Cookie",
    `session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
  res.status(204).send();
});

authRouter.get("/me", requireAuth, async (req: Request, res: Response) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, req.user!.userId),
  });
  if (!user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});
