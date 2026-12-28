# CampusRider Architecture

## System Shape

- React/Vite frontend calls Express APIs with credentialed cookies.
- PostgreSQL is the source of truth for users, locations, fares, wallets, orders, and bills.
- Drizzle provides typed SQL and transactions.
- HMAC-signed HttpOnly sessions identify users; middleware maps roles to endpoints.

## Concurrency and Rider Credits

Order acceptance runs in one database transaction:

1. Update `rider_wallets.creditsRemaining` with `creditsRemaining - 1` only when `> 0`.
2. Update `orders.status` to `ACCEPTED` only when status is `PENDING`.
3. Insert the `ORDER_ACCEPT` credit transaction.

The conditional order update prevents a second rider from claiming the same order. The conditional wallet update prevents negative credits. Throwing an error inside the transaction rolls all successful statements back.

## Bill Integrity

The rider can add and remove bill items while status is `DRAFT`. Add/send operations recompute:

`subtotal = sum(qty * unitPriceInr)`
`total = subtotal + server deliveryFeeInr`

The client never supplies a total. `DRAFT -> SENT -> APPROVED` constrains edits and approval. Transactions update bill and order status together.

## Identity Verification

The `@nitsri.ac.in` regex is a first-pass filter for clean demo and placement review. Production should add college email OTP verification or an institutional identity provider.

## Known Real-World Limitation

Recharge confirmation is mocked. A real launch needs payment-provider webhook verification, idempotency keys, refund and dispute flows, and reconciliation.

## Data and Operations

Local development uses Docker Compose + PostgreSQL. `demo:seed` is separate from server startup and is safe to rerun; it resets only named demo users and sample records.
