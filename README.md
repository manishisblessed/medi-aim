# All India Meditac — Healthcare E-Commerce Platform

B2B + B2C e-commerce platform for **ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED**: surgical
instruments, medical/hospital/diagnostic equipment, consumables and disposables.

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions, Turbopack) + TypeScript |
| Styling | Tailwind CSS v4, motion/react animations, lucide icons, sonner toasts |
| Database | PostgreSQL (Supabase-compatible) via Prisma 6 |
| Auth | JWT sessions (jose), bcryptjs, role-based access (8 roles) |
| Payments | Razorpay (server-side orders, signature verification, idempotent webhooks, refunds) + configurable COD |
| Shipping | Shiprocket behind a swappable `ShippingProvider` interface |
| Storage | Any S3-compatible bucket (AWS S3 / Cloudflare R2 / MinIO) |
| Tests | Vitest (pricing, GST, order flow, validation) |

See [DEVELOPMENT_PROGRESS.md](./DEVELOPMENT_PROGRESS.md) for a phase-by-phase status.

---

## Local development

Prerequisites: Node 20+, PostgreSQL 14+ running locally.

```bash
# 1. Install
npm install

# 2. Configure environment
cp .env.example .env
#    - set DATABASE_URL, e.g. postgresql://postgres:postgres@localhost:5432/meditac
#    - set AUTH_SECRET:  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
#    Everything else is optional in dev (emails log to the console, COD works without Razorpay).

# 3. Create the database schema
npx prisma db execute --url "postgresql://postgres:postgres@localhost:5432/postgres" --stdin <<< "CREATE DATABASE meditac;"   # once
npm run db:generate
npm run db:migrate

# 4. Seed demo data (9 categories, 6 brands, 18 products, coupons, admin account)
npm run db:seed
#    Admin login: SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD from .env,
#    or admin@meditac.local with a random password printed ONCE by the seed.

# 5. Run
npm run dev          # http://localhost:3000  (admin panel at /admin)
```

Other scripts: `npm run build` · `npm test` · `npm run lint`.

Demo coupons: `WELCOME10` (B2C, 10% up to ₹500, min ₹1,000) · `BULK5` (B2B, 5%, min ₹10,000).

---

## Production deployment

### 1. Database — Supabase (or any PostgreSQL)

1. Create a project at supabase.com (pick the region closest to your host, e.g. Mumbai)
   and note the database password you set.
2. Open **Connect** in the project dashboard and copy two strings:
   - **Transaction pooler** (port `6543`) → this is the app's `DATABASE_URL`; append
     `?pgbouncer=true&connection_limit=1`
   - **Session pooler** (port `5432`) → this is `DIRECT_URL`, used only by Prisma CLI
     for migrations and seeding
   (Avoid the "direct" `db.<ref>.supabase.co` host — it is IPv6-only, which many
   networks and serverless hosts cannot reach.)
3. Apply migrations and seed from your machine with both URLs set:

   ```bash
   npm run db:migrate   # prisma migrate deploy (uses DIRECT_URL)
   npm run db:seed      # set SEED_ADMIN_EMAIL + SEED_ADMIN_PASSWORD first
   ```

Note: Supabase free-tier projects pause after a week of inactivity — resume them from
the dashboard, or upgrade for an always-on database.

### 2. Application host (Vercel or any Node host)

- Build command `npm run build`, start `npm start`.
- Set every variable from `.env.example`. Minimum for production:
  `DATABASE_URL`, `AUTH_SECRET` (32+ chars), `NEXT_PUBLIC_APP_URL`, `STORE_GSTIN`,
  `STORE_PICKUP_PINCODE`, Razorpay keys.
- The admin **Settings → Integrations** panel shows which variables the server can see
  (presence only — values are never displayed).

### 3. Razorpay

1. Dashboard → API Keys → set `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET`.
2. Dashboard → Webhooks → add `https://<your-domain>/api/payments/razorpay/webhook`
   with events `payment.captured`, `payment.failed`, `refund.processed`; set the same
   secret in `RAZORPAY_WEBHOOK_SECRET`.
3. Payments are verified **server-side only**: HMAC signature on the verify action *and*
   on the raw webhook body; duplicate webhook deliveries are deduplicated by event id.
4. COD can be switched on/off at **Admin → Settings** without redeploying.

### 4. Shiprocket

- Create an API user (Settings → API) and set `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`,
  `SHIPROCKET_PICKUP_LOCATION` (must match a pickup location name in your Shiprocket account).
- Without these, serviceability checks fall back gracefully and admins can still record
  manual shipments (courier + AWB).

### 5. S3-compatible storage (product images)

- AWS S3: set `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
- Cloudflare R2 / MinIO: additionally set `S3_ENDPOINT` (path-style is handled automatically)
  and `S3_PUBLIC_BASE_URL` for the public CDN/custom domain.
- Without storage configured, admins can still attach images by URL.

### 6. Email (SMTP)

- Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`.
- Unset in dev, all emails are printed to the server console instead.

---

## Security model (summary)

- All prices, totals, coupons and stock are recomputed **server-side** on every mutation.
- Orders are never marked paid from the client; only signature-verified captures do that.
- Stock uses a reserve → commit/release pattern inside transactions with guarded updates.
- Every admin mutation re-checks RBAC and writes an audit log entry (viewable at /admin/audit).
- Medicines flagged `SCHEDULE_DRUG`/`requiresRx` are forced to `COMPLIANCE_HOLD` and cannot be
  sold until applicable licensing and regulatory requirements are verified.
- `.env` is gitignored; `.env.example` carries names only. No credentials exist in the codebase.

## Project layout

```
prisma/              schema, migrations, seed
src/app/(storefront) public store (home, shop, product, cart, checkout, policies)
src/app/(auth)       login, register (B2C/B2B), verification, password reset
src/app/account      customer area (orders, invoices, addresses, profile)
src/app/b2b          B2B landing + approved-buyer dashboard (quotes, RFQ)
src/app/admin        back office (catalog, inventory, orders, customers, b2b,
                     coupons, payments, reports, cms, staff, settings, audit)
src/app/api          Razorpay webhook, serviceability, uploads
src/lib              domain logic (pricing, cart, orders, settings, rbac, shipping,
                     payments, storage, email, validation) + server actions
src/components       UI primitives, storefront + admin components, motion helpers
```
