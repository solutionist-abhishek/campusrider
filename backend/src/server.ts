import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { env } from "./config/env.js";
import cors from "cors";
import { quoteRouter } from "./routes/quote.routes.js";
import { orderRouter } from "./routes/order.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { adminRouter } from "./routes/admin.routes.js";
import { walletRouter } from "./routes/wallet.routes.js";
import { chatRouter } from "./routes/chat.routes.js";

const app = express();
const PORT = env.PORT;

type RateEntry = { count: number; resetAt: number };
const authRateWindow = new Map<string, RateEntry>();
const orderRateWindow = new Map<string, RateEntry>();

function rateLimit(store: Map<string, RateEntry>, limit: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const entry = store.get(ip);
    if (!entry || entry.resetAt <= now) {
      store.set(ip, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (entry.count >= limit) {
      res.status(429).json({ error: "Too many requests; please try again later" });
      return;
    }
    entry.count += 1;
    next();
  };
}

app.use(cors({
  origin: env.FRONTEND_URL || process.env.CORS_ORIGIN || "http://localhost:5173",
  credentials: true,
}));
app.use(express.json({ limit: "100kb" }));

app.use("/api/auth/login", rateLimit(authRateWindow, 10));
app.use("/api/orders", rateLimit(orderRateWindow, 30));

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.use("/api", quoteRouter);
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/wallet", walletRouter);
app.use("/api/orders", orderRouter);
app.use("/api", chatRouter);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled API error:", err instanceof Error ? err.message : err);
  const postgresError = err as { code?: string };
  if (postgresError.code === "23505") {
    res.status(409).json({ error: "A conflicting record already exists" });
    return;
  }
  if (
    postgresError.code === "23503" ||
    postgresError.code === "23514" ||
    postgresError.code === "22P02"
  ) {
    res.status(400).json({ error: "Invalid database value" });
    return;
  }
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`CampusRider backend listening on 0.0.0.0:${PORT}`);
});
