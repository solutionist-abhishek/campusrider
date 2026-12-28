# CampusRider

CampusRider is a React + Vite + Tailwind frontend and Express + PostgreSQL + Drizzle backend for campus parcel, canteen, and outside-shop delivery.

## Architecture

- `frontend/`: React workspace, authentication, rider wallet, chat/bill UI, and admin controls.
- `backend/`: Express APIs, Zod validation, Drizzle ORM, PostgreSQL, signed HttpOnly sessions.
- PostgreSQL tables cover locations, route pricing, users, orders, bills, wallet credits, chat messages, promos, and admin audit data.

## Roles

- `USER`: registers, creates orders, views owned or active orders, chats, and approves bills.
- `RIDER`: accepts orders, manages rider wallet credits, marks pickup, edits chat bills, sends bills, and delivers with OTP.
- `ADMIN`: changes pricing configuration and route fares and manages recharge packs.

## Pricing

Delivery fare is calculated server-side:

`baseFare + (itemsCount - 1) * extraItemFee + (rainMode ? rainSurcharge : 0)`

Chat-billed item totals are recomputed from database rows:

`subtotal = sum(qty * unitPrice); total = subtotal + deliveryFee`

## Demo Setup

1. Start Docker Desktop and the `campusrider-postgres` container.
2. Configure `backend/.env` with `PORT`, `DATABASE_URL`, `SESSION_SECRET`, and optional admin credentials.
3. Run `npm run db:push` and `npm run db:seed` inside `backend/`.
4. Run `npm run dev` in `backend/` and `frontend/`.

## Known Limitation

Recharge payments are demo-only: the wallet recharge endpoint accepts an optional payment reference and adds credits without integrating a real payment provider.

## Docker and Demo Reset

For a local containerized backend:

```bash
cp .env.example .env
docker compose up --build
cd backend
npm run db:push
npm run demo:seed
```

`demo:seed` is an explicit idempotent command. It ensures demo locations, 56 route fares, demo student/rider/admin accounts, wallet credits, and two reviewer-friendly sample orders.

## Deployment & Environment Variables

Configure the backend with:

- `PORT`
- `DATABASE_URL`
- `SESSION_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `NODE_ENV=production`

Recommended hosting pairing:

- Neon or Supabase for PostgreSQL
- Render or Railway for the Express backend
- Vercel or Netlify for the Vite frontend

In production, set CORS to the exact deployed frontend origin. Session cookies require HTTPS; the backend enables `Secure` when `NODE_ENV=production`.

### Neon + Render + Vercel

Configure the Render backend:

- Root Directory: `backend`
- Build Command: `npm ci && npm run build`
- Start Command: `npm run start`
- `DATABASE_URL`: Neon pooled PostgreSQL connection string
- `SESSION_SECRET`: a random value of at least 16 characters
- `NODE_ENV=production`
- `FRONTEND_URL=https://<your-vercel-project>.vercel.app`
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the initial admin seed

Configure the Vercel frontend:

- Root Directory: `frontend`
- Framework Preset: `Vite`
- Build Command: `npm run build`
- Output Directory: `dist`
- `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`

After creating the Render service, set `FRONTEND_URL` again to the exact Vercel deployment origin and redeploy. Render health endpoint: `https://<your-render-service>.onrender.com/health`.
