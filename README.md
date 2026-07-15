# Nexus GSM — production-grade e-commerce platform (Next.js 15)

A complete, Romanian-language webshop **and** admin back-office for a phone store,
built to production standards and runnable end-to-end **with zero API keys**. This
is a portfolio showcase under a fictional brand ("Nexus GSM"); every integration
ships as a demo provider that swaps to the real service the moment an env key exists.

> **Live demo:** run locally in one command (below) — the whole flow works with no
> accounts, no keys, no external services.

---

## Why this project is worth a look

It's not a toy CRUD app. The interesting engineering:

- **Concurrency-safe inventory, per physical unit.** Phones are tracked per IMEI, so
  double-selling is *structurally impossible*. Order placement is one transaction that
  re-prices from the DB (client totals are display-only), claims specific IMEIs via a
  guarded `updateMany`, and empties the cart. Proven with race tests: 10 concurrent
  buyers on 3 phones → exactly 3 win, each with a **distinct IMEI**; partial failures
  roll back completely.
- **Adversarial test suite, validated by sabotage.** 144 unit/integration + 4 E2E
  tests cover N-way stock races, double-cancel, concurrent success+failure capture,
  coupon assault, and hostile Zod payloads. The guards were then *deliberately
  removed* to confirm the tests actually fail — mutation-testing intuition without the
  framework.
- **Cryptographically verified payment webhook.** The Netopia (RO card gateway) IPN
  is the only source of payment truth: an **RS512 JWT** verified with `jose`
  (issuer + POS audience + `sub = base64(sha512(raw body))`), idempotent capture.
- **Romanian e-invoicing compliance.** Idempotent Oblio + ANAF **e-Factura** issuing
  (exactly once per order), VAT-inclusive line math, PF invoices without CNP.
- **Provider-seam architecture (dependency inversion).** Payments, invoicing, email,
  uploads and company lookup each hide behind an interface with a **mock** and a
  **real** implementation chosen by a factory — the app runs fully in demo mode and
  goes live by config, not a rewrite.
- **Measured performance.** Profiled and cut warm page loads ~**25×** (checkout
  1540 ms → 36 ms) via per-request query dedupe (`React cache()`), parallelized reads,
  and a production run mode.
- **Security hardening.** Per-IP rate limits on all public actions, magic-byte upload
  validation, anti-enumeration auth, HTML-escaped emails, append-only audit log.

---

## Tech stack

**Next.js 15** (App Router, Server Actions, API routes) · **React 19** · **TypeScript** ·
**Tailwind CSS v4** · **Prisma 7** (driver adapters; SQLite in dev → Postgres-portable
schema, integer-money, union statuses) · **Zod** at every boundary · custom **JWT auth**
(jose HS256 + bcrypt, RBAC: CLIENT/STAFF/OWNER) · **Vitest** (unit + integration) +
**Playwright** (E2E) · provider seams for **Netopia**, **Oblio/ANAF e-Factura**,
**Resend**, **Vercel Blob**, **ANAF v9**.

Design docs: [`architecture.md`](architecture.md) · [`plan.md`](plan.md).

---

## Run it locally (zero keys)

```bash
npm install
npm run db:seed        # loads realistic demo catalog, reviews, coupons
npm run dev            # http://localhost:3005
```

- **Storefront:** browse, filter, add to cart, full guest checkout (ramburs / demo
  card / easybox / pickup, PF/PJ billing with CUI validation, coupons), order tracking,
  online returns, product reviews.
- **Admin:** `/admin` — `admin@nexusgsm.example` / `admin-demo-123` (OWNER role).
  Full product/variant/category CRUD, order pipeline, IMEI stock, dashboard, CSV
  import/export, audit log.

```bash
npm test               # 144 unit/integration tests
npm run test:e2e       # reseeds demo data, then Playwright E2E
npx tsc --noEmit       # type-check
```

For a fast, production-mode demo: `npm run build` then `npm run demo`.

---

## Notes

- **Fictional brand.** All shop identity (name, phone, address) lives in
  `src/config/site.ts` and is fictional demo data. Product photos are licensed stock
  (credits in [`docs/photo-credits.md`](docs/photo-credits.md)).
- **Money** is integer *bani* end-to-end, recomputed server-side; a client total is
  never trusted.
- Built by **Flavius Vranău** — github.com/flaviusvranau1
