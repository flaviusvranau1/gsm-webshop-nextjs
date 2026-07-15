# plan.md — Nexus GSM webshop

> Phase-3 artifact (Planificator). One phase = one feature branch, small
> commits, journal updated in the same commit, milestone tag `v0.N` at the
> end. "Done" for every phase = tsc + build + `vitest run` green + the
> phase's own smoke test, recorded in PROJECT_CONTEXT.md.

| # | Phase (branch) | Delivers | Done when |
|---|---|---|---|
| 0 | `main` (foundation) | Scaffold, git+GitHub private repo, artifacts, design tokens, pure domain logic + unit tests, Vitest/Playwright setup, site.ts | tests green, tagged `v0.0` 🚦 |
| 1 | `feat/catalog` | Prisma schema (DeviceModel, Category, Product, Variant, StockUnit, AccessoryCompatibility, PriceHistory), seed ~30 realistic demo products, category pages with filters (brand/price/condition/compatible model), product page with variants + compatible accessories, badges, SEO+JSON-LD | browse works, build green |
| 2 | `feat/cart` | Cart+CartItem (cookie token), add/update/remove server actions, server-recomputed totals, cross-sell case+film block | cart math unit-tested, smoke |
| 3 | `feat/checkout` | Guest checkout wizard (contact → delivery CURIER/EASYBOX/RIDICARE → billing PF/PJ with ANAF seam → payment RAMBURS/CARD-demo → confirmation GSM-XXXXXX), policies shown pre-payment, atomic order placement | E2E checkout + anti-fraud suite green |
| 4 | `feat/orders-accounts` | Order statuses + transition guard, emails (confirmation+invoice PDF demo, admin notification), "Create account" button → set-password token flow, login/register, account area (orders/profile/addresses/wishlist), guest order lookup | email→account flow works in demo mode |
| 5 | `feat/inventory` | StockUnit IMEI management, transactional decrement/release, StockAdjustment journal, out-of-stock UI | concurrent double-order test green |
| 6 | `feat/admin-core` | Admin auth (separate) + roles, products CRUD (images upload seam, variants, IMEI units), orders list+detail (primary action button, demo invoice, cancel with stock release, internal notes, timeline) | fictional owner can add product & process order |
| 7 | `feat/admin-ops` | Simple dashboard (today/month sales, orders needing action), customers, settings (company, shipping fees, thresholds), audit log | metrics match seeded orders |
| 8 | `feat/reviews` | Moderated product reviews + aggregate rating + JSON-LD, Google Reviews widget, post-delivery review request email | review flow: post→moderate→display |
| 9 | `feat/hardening` | securitate.md checklist: rate limits, honeypot, magic-byte upload validation, robots, npm audit, secret grep; full test suite; visual QA desktop+mobile | checklist done or honestly deferred 🚦 |
| 10 | post-signing | Vercel+Neon+Blob deploy, .ro domain, real keys (Netopia/Oblio/Resend), AWB aggregator — each with cost confirmation | live smoke test |
| 11 | post-signing (COMPLET tier) | Installments badge, abandoned-cart email, discount codes, WhatsApp notifications, advanced dashboard, local SEO, Excel import; separately: repairs module, Google OAuth | per module |

Golden rules in force: no silent architecture changes (update
architecture.md first), one task at a time, prove by running, journal in
the same commit, human gate 🚦 at phases 0 and 9.
