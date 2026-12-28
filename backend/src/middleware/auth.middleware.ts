import type { NextFunction, Request, Response } from "express";
import { verifySession, type SessionPayload } from "../utils/auth.js";

declare global {
  namespace Express {
    interface Request {
      user?: SessionPayload;
    }
  }
}

function readSessionCookie(header: string | undefined): string | null {
  if (!header) return null;
  const cookie = header
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith("session="));
  if (!cookie) return null;
  return decodeURIComponent(cookie.slice("session=".length));
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = readSessionCookie(req.headers.cookie);
  const payload = token ? verifySession(token) : null;
  if (!payload) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  req.user = payload;
  next();
}

export function requireRole(
  ...roles: Array<"USER" | "RIDER" | "ADMIN">
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  };
}
