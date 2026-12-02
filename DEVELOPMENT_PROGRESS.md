# Development Progress — All India Meditac E-Commerce Platform

B2B + B2C healthcare e-commerce platform for **ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED**.

Stack: Next.js 16 (App Router, Turbopack) · TypeScript · Tailwind CSS v4 · Prisma 6 · PostgreSQL · Razorpay · Shiprocket · S3-compatible storage.

Legend: ✅ implemented & build-verified · 🟡 partial · ⬜ not started

---

## Phase 1 — Repository audit & foundation ✅

- ✅ Fresh repository; Next.js 16.4.6 + TypeScript strict + Tailwind v4 scaffold
- ✅ Prisma **6.19.3 pinned deliberately** (Prisma 8 removed the `generate` workflow this project relies on)
- ✅ `src/proxy.ts` (Next 16 replacement for middleware) guards `/admin`, `/account`, `/b2b/dashboard`
- ✅ Design system in `globals.css`: brand palette (white/deep navy/medical blue), gradient utilities
  (`text-gradient-animated`, `bg-hero-mesh`, `glass`, `btn-gradient`, `card-lift`, `shine`), keyframe
  animations with `prefers-reduced-motion` support
- ✅ Security headers in `next.config.ts` (X-Frame-Options DENY, nosniff, referrer/permissions policy)

## Phase 2 — Database ✅

- ✅ `prisma/schema.prisma`: 40+ models — users, business_profiles (+documents), addresses, categories,
  brands, products (+images/variants/attributes/qty_discounts), inventory + warehouses + stock_movements,
  suppliers + purchase_entries, carts, wishlists, orders + items + status_history, payments,
  payment_webhooks (unique `eventId`), refunds, shipments, invoices (CGST/SGST/IGST snapshot), coupons,
  b2b_price_lists, quotations (+items), reviews, banners, testimonials, static_pages, settings,
  notifications, audit_logs
- ✅ Migration `0001_init` generated offline (`prisma migrate diff`), applied to local PostgreSQL
- ✅ Idempotent seed: admin from `SEED_ADMIN_*` env (or random, printed once), 9 categories, 6 brands,
  18 products (incl. one COMPLIANCE_HOLD pharma demo), tiers, coupons (WELCOME10/BULK5), testimonials
- ✅ All money stored as integer paise; GST-inclusive pricing split server-side

## Phase 3 — Authentication & RBAC ✅

- ✅ JWT sessions (jose HS256, httpOnly `aim_session` cookie), bcryptjs cost 12
- ✅ Email verification + password reset with sha256-hashed one-time tokens
- ✅ 8 roles; `AREA_ACCESS` map (dashboard/products/inventory/orders/customers/b2b/pricing/payments/
  reports/cms/staff/settings/audit); guards `requireStaff` / `requireUser` / `requireApprovedB2B`
- ✅ Every server action re-authorizes; nothing trusts the client
- ✅ Rate limiting (in-memory sliding window) on auth + checkout actions

## Phase 4 — Storefront (B2C) ✅

- ✅ Home (animated hero w/ floating orbs, categories, featured products, testimonials, stats band)
- ✅ Shop with filters/sort/pagination, category pages, full-text search
- ✅ Product detail: gallery, variants, qty tier table, pincode serviceability check, reviews
- ✅ Cart (guest cookie cart merged on login), coupons, free-shipping progress bar
- ✅ Checkout: address book, COD (admin-toggleable) + Razorpay modal
- ✅ Account area: profile, orders with live progress tracker, cancel/retry payment, GST invoice
  (print-ready HTML), addresses, wishlist
- ✅ Policy pages render CMS content from DB with built-in fallbacks
- ✅ Animations: motion/react scroll reveals, staggered grids, gradient effects, skeletons, empty states

## Phase 5 — B2B portal ✅

- ✅ Business registration (GSTIN validated, business type, drug licence field)
- ✅ Approval workflow: PENDING → APPROVED/REJECTED/SUSPENDED with email + in-app notification
- ✅ Wholesale pricing engine precedence: negotiated B2BPriceList → qty tiers → wholesalePrice → retail
- ✅ RFQ: request quote (qty + target price) → admin responds per-line with validity → customer
  accepts (converts to order at quoted prices, stock reserved in the same transaction) or declines
- ✅ B2B dashboard: status notices, stats, quote list, negotiated price list

## Phase 6 — Admin panel ✅

- ✅ Dashboard: 8 stat cards, 30-day gradient revenue chart, B2B/B2C split, low-stock & top products
- ✅ Products: full editor (pricing/tiers/specs/compliance/images via S3 or URL), CSV import
  (quote-aware parser, imports as DRAFT) & export, categories + brands CRUD
- ✅ Inventory: multi-warehouse stock, guarded adjustments with movement audit trail, suppliers,
  purchase entries (stock-in)
- ✅ Orders: filterable list, detail with status machine (`allowedTransitions`), stock
  commit/release on transitions, shipment creation (manual or Shiprocket), refunds (Razorpay API or
  manual record, capped at order total), admin notes
- ✅ Customers: list with LTV, detail (profile, business, addresses, purchase history), suspend/reactivate
- ✅ B2B approvals queue with document links; quotations desk (per-line quoted pricing)
- ✅ Coupons CRUD (percent/fixed, caps, usage/per-user limits, audience, expiry; used coupons
  deactivate instead of delete)
- ✅ Payments: transactions, refunds, webhook event log with verification/processing status
- ✅ Reports: date-ranged sales/GST/product/customer summaries + 4 CSV exports
- ✅ CMS: banners (placement/gradient/schedule), testimonials, policy-page editor
- ✅ Staff (SUPER_ADMIN only): create accounts, change roles, suspend; cannot touch self/super admin
- ✅ Settings: COD toggle + shipping charges (stored in `settings`, read by cart engine), integration
  health panel (env presence only — secrets never displayed)
- ✅ Audit log viewer with entity filters and search

## Phase 7 — Payments (Razorpay) ✅

- ✅ Server-side order creation; amounts always recomputed server-side from DB prices
- ✅ Signature verification with `timingSafeEqual`; client success is **never** trusted
- ✅ Idempotent webhook (unique `eventId` insert), raw-body HMAC check, 500-on-error for retry
- ✅ `finalizePaidOrder` idempotent (verify action + webhook can both fire safely)
- ✅ Refund API integration + manual refund records; COD configurable via admin settings

## Phase 8 — Shipping (Shiprocket) ✅

- ✅ `ShippingProvider` interface — Shiprocket is a swappable implementation, credentials env-only
- ✅ Token caching, serviceability (pincode → couriers/ETA), shipment creation, tracking, cancel
- ✅ Manual shipment fallback (courier + AWB) when API is not configured

## Phase 9 — Order lifecycle & invoices ✅

- ✅ PENDING_PAYMENT → CONFIRMED → PROCESSING → PACKED → SHIPPED → OUT_FOR_DELIVERY → DELIVERED,
  plus CANCELLED / RETURNED / REFUNDED; transition rules unit-tested
- ✅ Inventory reserve → commit/release pattern with StockMovement audit; guarded `updateMany`
  prevents oversell
- ✅ Immutable order-item + invoice snapshots; GST invoice numbers; CGST/SGST vs IGST by
  place-of-supply (seller state: Delhi)

## Phase 10 — Security & compliance ✅

- ✅ RBAC on every page and action; Zod validation on all inputs; Prisma (no raw SQL)
- ✅ Secure cookies (httpOnly, sameSite=lax, secure in prod); no secrets in client bundles
- ✅ Audit logging across all admin mutations; webhook signature validation
- ✅ **Regulatory**: SCHEDULE_DRUG / `requiresRx` products are forced to COMPLIANCE_HOLD on save and
  blocked from carts until licensing is verified; drug-licence fields captured on B2B profiles
- ✅ `.env.example` contains variable names only

## Phase 11 — Testing 🟡

- ✅ Vitest: 31 unit tests passing — pricing precedence (B2C/B2B/negotiated/tiers), GST split &
  CGST/SGST/IGST breakup rounding, order-status transition rules, auth/GSTIN/coupon validation schemas
- ⬜ Integration/E2E tests (checkout, webhook) — would need a test DB harness

## Phase 12 — Documentation 🟡

- ✅ This progress file; `.env.example` fully documented
- ✅ README with local setup + production deployment (Neon/Razorpay/Shiprocket/S3/SMTP)

---

## Known limitations / follow-ups

- Rate limiting is in-memory (per-instance); swap for Redis/Upstash when scaling horizontally
- Emails log to console until SMTP env vars are set (intentional dev fallback)
- Product reviews are post-purchase but not yet moderated in admin
- `npm audit` reports 4 high advisories, all inside the **Prisma CLI's own dependency chain**
  (`deepmerge-ts`, `effect` via `@prisma/config`) — build-time tooling, not the runtime
  `@prisma/client` shipped to production. The proposed fix is Prisma 7+, a breaking upgrade this
  project deliberately avoids (see Phase 1); revisit when migrating to Prisma 7/8
- Business document upload (GST certificate etc.) has schema + admin display; the B2B-side upload UI
  uses the generic S3 upload route and can be extended to a guided flow
