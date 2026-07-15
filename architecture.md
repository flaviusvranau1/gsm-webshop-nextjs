# architecture.md — Nexus GSM webshop

> Phase-2 artifact (Arhitect). Approved by Flavius on 2026-07-11 via the
> session plan. No code beyond this design without updating this file.

## Stack (proven combination — see skill `stack-uri.md`)

- **Next.js 15.5 (App Router) + React 19 + TypeScript**, `src/` + `@/*`.
  NO static export — the shop needs API routes, server actions, webhooks.
- **Tailwind CSS v4** (CSS-first `@theme` in globals.css). Design tokens
  reused from urban-gsm-brasov: ink `#0a0a0b`, paper `#fafaf8`, volt
  `#ccff00`; Inter + Space Grotesk (latin-ext).
- **Prisma + SQLite locally / Neon Postgres in production.** Postgres-safe
  schema from day one: NO Prisma enums, NO Decimal — statuses are strings
  validated by TS unions + Zod; money is integer bani.
- **Auth:** custom JWT cookie (jose HS256 + bcryptjs). Roles CLIENT /
  STAFF / OWNER. Set-password tokens: 256-bit random, SHA-256 stored,
  72h expiry, single-use. Admin login separate from shopper login.
- **Zod + react-hook-form** at every boundary.

## The provider-seam pattern (dependency inversion)

```
src/lib/<service>/
  types.ts   ← interface (the ONLY thing the app imports)
  mock.ts    ← demo provider, zero keys, works instantly
  real.ts    ← live provider, server-side key from env
  index.ts   ← factory: real when env key exists, else mock
```

Seams: `payments` (demo → Netopia), `invoicing` (demo PDF → Oblio +
e-Factura), `email` (console → Resend), `uploads` (local disk → Vercel
Blob), `anaf` (mock → ANAF v9 CUI lookup).

## Code layout (SOLID, pragmatic)

- `src/lib/domain/` — PURE logic, no I/O: money, cart math, validators,
  order codes, status transition map. Fully unit-tested.
- `src/lib/services/` — orchestration with DB + seams (placeOrder,
  fulfillOrder, adjustStock…). Integration-tested.
- API routes / server actions stay thin: Zod parse → service call →
  response. Client components never import Prisma or `real.ts`.

## Data model (Prisma, essentials)

`DeviceModel` (brand+model nomenclature; reused by catalog, accessory
compatibility, and future repairs module) · `Category` (2 levels) ·
`Product` (status DRAFT/ACTIV/ARHIVAT, brand, warranty months, optional
DeviceModel link, ordered images) · `Variant` (SKU, priceBani,
compareAtBani, options: storage/color/condition NOU|SWAP|SH|REFURBISHED +
grade A+|A|B|C + batteryPct) · `StockUnit` (IMEI per physical unit for
phones; status IN_STOC/REZERVAT/VANDUT/RETURNAT) · `AccessoryCompatibility`
(m:n accessory↔DeviceModel) · `Cart`+`CartItem` (cookie token) ·
`Order`+`OrderItem` (price snapshot, code GSM-XXXXXX, orderStatus,
paymentStatus, paymentMethod RAMBURS|CARD, shippingMethod
CURIER|EASYBOX|RIDICARE_MAGAZIN, billing PF/PJ incl. CUI) · `User` ·
`SetPasswordToken` · `Review` (moderated) · `WishlistItem` ·
`StockAdjustment` (journaled, with reason) · `PriceHistory` (Omnibus) ·
`AuditLog` · `Setting` (key/value: shipping fees, thresholds, company).

## Money & trust invariants (non-negotiable)

1. Prices come from the DB; client totals are display-only.
2. Order placement = ONE transaction: re-price, check+decrement stock
   (specific IMEIs for phones), create order. Concurrent buyers of the
   last unit: exactly one succeeds.
3. Fulfillment (card payments) is idempotent: webhook + confirmation-page
   fallback both guard with updateMany keyed on current paymentStatus.
4. Status changes go through the transition map AND a guarded updateMany.

## Testing architecture

- **Unit (Vitest):** all of `src/lib/domain/` — money, VAT, Omnibus,
  cart totals, CUI/phone validators, transitions, order codes.
- **Integration (Vitest + throwaway SQLite):** atomic stock under
  concurrency, idempotent fulfillment (replayed webhook), server
  re-pricing of tampered carts, token single-use/expiry, cross-user
  access denial, illegal status change via API → 403.
- **E2E (Playwright):** guest checkout (ramburs+card, PF+PJ), email→
  account creation flow, admin order processing. Runs before merging.
- Fixtures: deterministic seed; tests never touch the dev DB.

## Rejected alternatives (why)

- Shopify/WooCommerce/Gomag: recurring cost, no repairs module, no
  ownership — conflicts with the sales pitch (ownership, ~10 EUR/mo).
- NextAuth/Auth.js now: heavier than needed before OAuth; custom JWT
  module is proven in miami-black-limo and covers set-password flow.
- Stripe as default: available in RO but pricier than Netopia
  (0.99%+0.30 lei) and no installments; Netopia is the go-live target —
  demo provider first either way.
- Prisma enums / Decimal: break the SQLite→Postgres config-only switch.
