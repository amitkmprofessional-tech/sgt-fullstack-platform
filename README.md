# Shubham Gifts & Tattoo · SGT

A full-stack storefront and administrator dashboard for a gift and tattoo studio in Mathikere, Bengaluru. Built with React, Express, Prisma and PostgreSQL.

**Project status** · Local development and testing. No live deployment. Catalogue prices are illustrative.

## The problem

A custom gift order starts with a conversation about the design. A tattoo appointment also needs a preferred date and a decision from the studio. SGT captures both kinds of requests without asking customers to create accounts. Staff can review requests, update their status and maintain the product catalogue from a protected dashboard.

### Try the two workflows

1. **Customer** — Search the catalogue for a mug, select **Enquire Now** and submit a message. The form carries the selected product name into the enquiry.
2. **Studio administrator** — Sign in at `/admin/login`, filter pending enquiries and mark one as contacted. Open an appointment request to review its preferred date before confirming or cancelling it.

The storefront also offers category filtering, a gallery and a tattoo request form. An appointment submission records a request. Staff confirmation is a separate step. There is no checkout, payment processing or automatic slot reservation.

## Architecture

```mermaid
flowchart LR
  C[Customer storefront] -->|Public JSON API| E[Express 5]
  A[React admin dashboard] -->|Cookie and trusted origin| M[Admin middleware]
  M --> E
  E --> P[Prisma 7 and pg adapter]
  P --> D[(PostgreSQL 17)]
```

- **Browser** — React 19, Vite, JavaScript, CSS and native Fetch. The admin UI loads separately under `/admin`. Both interfaces share one API base URL.
- **Server** — Node.js, CommonJS and Express. Routers enforce access policies, controllers validate requests and a shared Prisma client manages database access.
- **Operations** — Docker Compose runs PostgreSQL locally. The API exposes separate liveness and database readiness probes and drains connections during shutdown.

### Database design

| Model | Key and stored information | Design choice |
| --- | --- | --- |
| Product | Serial integer ID, name, description, category, integer price, currency, sample flag, image URL | Category index and database-generated IDs |
| Enquiry | UUID, name, phone, product name, message, status, creation time | Retains the submitted name if the catalogue changes |
| Appointment | UUID, name, phone, service, preferred date, message, status, creation time | PostgreSQL DATE preserves the customer's calendar day |
| Admin | UUID, unique email, bcrypt hash, timestamps | Private account creation and explicit safe response fields |

Enquiries and appointments start at `PENDING`. Enquiries also support `CONTACTED` and `COMPLETED`. Appointments support `CONFIRMED`, `COMPLETED` and `CANCELLED`. Composite indexes on status, creation time and ID support newest-first review. Status updates preserve the original customer information.

See the [Prisma schema](backend/prisma/schema.prisma) and [versioned migrations](backend/prisma/migrations).

## Run locally

Use Node.js 22.19+ on the 22.x line, npm, Docker and Docker Compose v2 or newer. The following setup assumes a **fresh clone and a new local database**. Keep existing environment files and database volumes if you already have a working installation.

### 1. Configure the environment

From the repository root, copy the templates once.

```sh
cp -n .env.example .env
cp -n backend/.env.example backend/.env
```

| File | Variables | Local configuration |
| --- | --- | --- |
| `.env` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Choose fresh local values for the Compose database |
| `backend/.env` | `DATABASE_URL` | Use matching credentials and database in the URL below |
| `backend/.env` | `JWT_SECRET`, `JWT_EXPIRES_IN` | Generate an independent random secret with at least 32 bytes of entropy. Use `30m` for the session lifetime |
| `backend/.env` | `NODE_ENV`, `PORT`, `FRONTEND_ORIGIN` | `development`, `5002`, `http://localhost:5173` |
| `backend/.env` | `HOST`, `TRUST_PROXY`, `SUBMISSION_LIMIT`, `SHUTDOWN_MS` | Omit HOST for loopback. Keep proxy trust disabled. Defaults allow 10 submissions per endpoint per 15 minutes and 10 seconds to shut down |
| `frontend/.env` (optional) | `VITE_API_BASE_URL` | Defaults to `http://localhost:5002/api` locally and `/api` in a production build |

Database URL format, with placeholders to replace locally:

```text
postgresql://<user>:<password>@127.0.0.1:5433/<database>
```

Percent-encode special characters in URL components. Keep the raw password in the Compose environment file. Use a password manager to generate secrets. Vite variables are public browser configuration.

### 2. Start PostgreSQL and initialize the new database

```sh
docker compose up -d postgres
docker compose ps
```

Wait for a healthy container. Compose publishes PostgreSQL on loopback port 5433 and retains data in the named `sgt_postgres_data` volume. Initialization variables apply to an empty volume.

```sh
cd backend
npm ci
npm run prisma:validate
npm run prisma:generate
npm run prisma:deploy
```

Check the database target before applying migrations. The deploy script applies the committed migrations using [the project configuration](backend/prisma7.config.ts).

### 3. Add demo data and start Express

From `backend/`, optionally seed the empty local catalogue and create the first administrator interactively.

```sh
node prisma/seed.js --seed-empty-local
npm run admin:create
npm run dev
```

The seed skips populated catalogues. The administrator CLI hides password input and refuses additional accounts. Choose a nonblank password of at least 15 Unicode characters and at most 72 UTF-8 bytes.

### 4. Start Vite in a second terminal

```sh
cd frontend
npm ci
npm run dev
```

Open [the storefront](http://localhost:5173) or [admin login](http://localhost:5173/admin/login). Keep the browser hostname consistent with the configured origin. Check [API health](http://localhost:5002/api/health) and [database readiness](http://localhost:5002/api/ready).

## REST API

All paths below use the `/api` prefix. Send JSON for requests with a body.

| Access | Method and path | Purpose |
| --- | --- | --- |
| Public | `GET /health`, `GET /ready` | Liveness and database readiness |
| Public | `GET /products?search=mug&category=Gifts`, `GET /products/:id` | Search names and descriptions, filter by exact category or retrieve an item |
| Public | `POST /enquiries` | Submit name, phone, product and message |
| Public | `POST /appointments` | Submit name, phone, preferredDate, service and message |
| Admin session | `POST /admin/auth/login`, `GET /admin/auth/me`, `POST /admin/auth/logout` | Sign in, check the session and clear the cookie |
| Protected | `GET` and `POST /admin/products`, `PATCH` and `DELETE /admin/products/:id` | Manage products |
| Protected | `GET /admin/enquiries`, `GET` and `PATCH /admin/enquiries/:id` | Review enquiries and update status |
| Protected | `GET /admin/appointments`, `GET` and `PATCH /admin/appointments/:id` | Review appointments and update status |

Customer submissions require ten-digit phone numbers and return HTTP 201 on success. Preferred dates use `YYYY-MM-DD`. Admin collections return `data` and `pagination` with page, limit, total and totalPages. Page size defaults to 20 and is capped at 100. Both request queues accept a status filter.

## Authentication and security

- First-admin creation uses a PostgreSQL transaction and table lock to serialize concurrent attempts. Passwords are hashed with bcrypt cost 12.
- Login sets a signed JWT in an HTTP-only, SameSite=Lax cookie scoped to `/api/admin`. Production cookies require HTTPS. The middleware checks token expiry and verifies that the account still exists.
- Admin writes require an exact trusted Origin. Credentialed CORS is restricted to the frontend origin. Administrator access is enforced by Express independently of React navigation.
- Login and public submission limits use process-local counters. Helmet sets API response headers. Customer list endpoints outside the admin API are restricted to direct local development/test tooling.
- Logout clears the browser cookie. A copied token can remain valid until expiry. Proxy trust stays disabled pending ingress verification.

## Tests and verification

```sh
cd backend
npm test
cd ../frontend
npm run lint
npm run build
```

Run the backend suite only against a local PostgreSQL server where the test role may create and drop disposable databases. The integration helpers use generated database names and verify database identity before applying SQL. Do not point the suite at a shared or production server.

| Recorded check | Result |
| --- | --- |
| Phase 5A full Node.js suite, including PostgreSQL integration | 97 passed, 0 failed |
| Repository preparation, database-free subset of the same suite | 37 passed, 0 failed |
| Frontend lint during repository preparation | Passed |
| Phase 5A Vite production build | Passed |

The suite covers validation, authentication, authorization, concurrent first-admin creation, persistence, pagination, product ID sequences, rate limits and shutdown. The subset count is included in the full suite count. Browser end-to-end verification remains planned.

## Repository map

```text
backend/
  prisma/          Schema, SQL migrations and optional local seed
  scripts/         Interactive administrator setup
  src/             Routes, controllers, middleware, shared libraries and fixtures
  test/            Node.js unit and integration tests
  test-support/    Disposable PostgreSQL setup
  server.js        Express entry point
frontend/
  public/          Storefront imagery
  src/
    admin/         Dashboard and request management
    components/    Customer dialogs and connection status
    services/      Shared API and credentialed admin requests
docker-compose.yml Local PostgreSQL service
```

## Planned improvements

- Add browser tests for customer submissions, expired sessions and administrator workflows.
- Add CI with an isolated PostgreSQL service and frontend build checks.
- Verify reverse-proxy client addresses, same-origin API routing and static-site security headers in staging.
- Test backup restoration and introduce shared rate-limit storage before scaling to multiple API instances.
