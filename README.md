# Sushi Shop

Full-stack sushi delivery platform: catalog, promotions, Stripe checkout, and real-time order tracking, built with idempotent payment webhooks, N+1-free queries, and AOP-based audit logging. **Java 21 / Spring Boot 4 / PostgreSQL / Redis / React 19 + TypeScript.** 590+ unit, controller and Testcontainers integration tests (~90% line coverage), zero-warning CI (ESLint + Java compiler with `-Werror`), WCAG AA accessibility audit, RBAC across 3 roles.

![Java](https://img.shields.io/badge/Java-21-orange)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.2.0-green)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue)
![React](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-6-blue)
![Docker](https://img.shields.io/badge/Docker-✓-blue)
![CI](https://github.com/AntonBas/sushi-shop/workflows/CI/badge.svg)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

**Live demo:** [sushi-bas-shop.vercel.app](https://sushi-bas-shop.vercel.app) — hosted on free tiers, so the first request may take up to a minute while the backend wakes up. Sign in with Google to try an order.

---

## Overview

Sushi Shop is a full-stack monolith application for online food ordering.
It covers the full order lifecycle: browsing the menu, placing an order,
payment, and real-time delivery tracking.

The system supports three roles:
- **User** — browsing, ordering, tracking
- **Admin** — managing products, promotions, orders, users and roles, audit logs
- **Courier** — order management and delivery status updates (shares the admin
  order view, without product/promotion access)

---

## Demo

[![Sushi Shop Demo](https://img.youtube.com/vi/RCVogRldj4Q/maxresdefault.jpg)](https://www.youtube.com/watch?v=RCVogRldj4Q)

---

## Features

### Storefront
- Product catalog with categories, search, images, reviews, and ratings
- Reviews limited to customers who received the product (delivered order)
- Active promotions with automatic discount calculation
- Shopping cart and checkout
- Order tracking with real-time status updates via WebSocket
- Stripe payment integration
- Order confirmation emails (on checkout for pay-on-delivery, after payment for online orders)
- User profile management
- JWT authentication with email verification
- Google OAuth2 login
- Responsive design

### Admin Panel
- Full product CRUD with image management
- Promotion management with conflict prevention
- Order management with status workflow
- Real-time order updates via WebSocket
- User management: search, role/verification filters, sorting by orders and total spent, role changes with confirmation
- Audit logs with filtering

### Courier Access
- Reuses the admin order management view — update order status, filter/search orders
- No product or promotion management access

---

## Key Engineering Highlights

- **Safe Stripe webhooks** — every webhook's signature is verified. An event is held in Redis as "processing" for 2 minutes and marked completed only after the database commit; a delivery that arrives in between gets a non-2xx answer, so Stripe retries it even if the first attempt dies. Payment rows are locked while they are confirmed
- **Automatic refunds** — a payment that arrives for a cancelled or already paid order is refunded through Stripe with an idempotency key; failed refunds are retried every 5 minutes, and the refund status is shown to the admin and the customer
- **Real-time updates only after commit** — WebSocket/STOMP messages and emails are sent in an `afterCommit` callback, so clients never see an order status that is later rolled back
- **Redis caching** — active promotions and popular products are cached and evicted after the database commit, so a concurrent request cannot cache stale data back; Redis also holds the JWT blacklist and Bucket4j rate-limit buckets shared across instances
- **Feature-based architecture** — organized the monolith by business domains with clear separation of controllers, services, repositories, DTOs, and mappers
- **Database optimization** — eliminated N+1 queries using `EntityGraph`, batch fetching, and targeted database indexes
- **Aggregated admin user list** — one grouped query returns each user with order count and delivered spending, sortable by those aggregates, plus a separate count query for pagination
- **Free-tier friendly scheduling** — the promotion cache scheduler queries the database only when the next promotion start/end is due, so the serverless PostgreSQL compute can auto-suspend between boundaries
- **Dynamic filtering** — implemented composable filtering with Spring Data JPA Specifications for products, orders, and audit logs
- **Promotion conflict prevention** — prevents a product from being in two active promotions whose periods overlap
- **Cross-cutting audit logging** — implemented with a custom `@Auditable` annotation and AOP
- **Session invalidation on sensitive changes** — password, email or role changes bump a per-user token version, so existing JWTs stop working and the auth cache is evicted
- **Drag-and-drop image reordering** — admin can reorder product images
- **Service layer separation** — split large services into focused services (OrderCreationService, OrderQueryService, ProductImageService, ReviewReplyService)
- **Validation hierarchy** — custom exceptions for all HTTP error scenarios with centralized handling
- **Token management** — separate TokenService for verification and password reset tokens
- **Scheduled cleanup** — automated cleanup of expired tokens, stale unverified accounts, and product/promotion cache entries when a promotion starts or ends
- **Transactional emails** — verification, password reset, email change and order confirmation emails are sent asynchronously after the transaction commits, with styled HTML templates
- **Accessibility (WCAG AA)** — dedicated audit and fixes: color-contrast across
  light/dark themes, focus-visible styles, focus trap/restoration in modals,
  ARIA labels on icon-only controls, full keyboard navigation
- **Resilience** — root `ErrorBoundary` to prevent white-screen crashes,
  custom 404 handling

---

## Architecture

**Feature-based package structure:** each business domain (`product/`, `promotion/`, `order/`, `payment/`, `review/`, `audit/`, `admin/`) is a self-contained package that keeps its entity, repository, service, mapper, controller, scheduled jobs and `dto/` together, instead of one global layer shared by the whole app. `user/`, `auth/`, and `token/` cover identity and access together. `mail/` and `file/` are shared infrastructure called *by* a domain rather than making business decisions themselves. `security/` and `shared/` stay global — JWT/WebSocket auth, rate limiting, validation, exceptions, config.

```mermaid
flowchart TD
    A[React Frontend] --> B[Spring Boot API]

    B --> OR["order/"]
    B --> PY["payment/"]
    B --> RS["product/ · promotion/ · review/ · user/ · ..."]

    PY -->|reads order · payment-confirmed event| OR

    OR --> DB[(PostgreSQL)]
    PY --> DB
    RS --> DB

    RS --> CACHE[(Redis)]

    PY --> ST[Stripe API]
    ST -->|webhook| PY

    OR --> WS[WebSocket / STOMP]
    WS --> A

    S["Schedulers: token cleanup, promotion cache"] --> DB
```

**Domain packages:**

| Package                     | Responsibility                                                    |
| ---------------------------- | ------------------------------------------------------------------ |
| `product/`                   | Catalog, categories; `cache/` and `image/` sub-packages            |
| `promotion/`                 | Promotions, discount rules, conflict prevention, promotion-cache eviction job |
| `order/`                     | Order lifecycle, checkout, real-time status via WebSocket/STOMP    |
| `payment/`                   | Stripe payment processing                                          |
| `review/`                    | Product reviews, ratings, admin replies                            |
| `audit/`                     | `@Auditable` AOP change log across admin actions                   |
| `admin/`                     | Admin user management: list with order statistics, role changes    |
| `user/` · `auth/` · `token/` | Registration, JWT/OAuth2 login, email verification & reset tokens; token and unverified-account cleanup jobs |
| `mail/`                      | Email sending via Brevo HTTP API (account and order emails)        |
| `file/`                      | Product image storage                                              |
| `security/`                  | JWT filter, OAuth2, WebSocket auth, CSRF header filter             |
| `shared/`                    | Cross-cutting config, exceptions, validation, rate limiting, events |

The frontend follows the same split: `frontend/src/features/<domain>/` (`product`, `review`, `promotion`, `order`, `auth`, `user`, `audit`) holds that domain's `api/`, `types/`, `hooks/`, `components/`, `pages/` and `admin/` pages; shared UI, layout, contexts and utilities stay in `components/`, `context/`, `hooks/common/` and `utils/`. Imports use the `@/` alias for `src/`; domain types live in each feature's `types/` and only truly shared types (`address`, `common`, `enums`) stay in `src/types/`.

---

## Security Highlights

- **Role-Based Access Control (RBAC):** separate workflows and permissions for User, Admin, and Courier, enforced at both API and UI level.
- **API rate limiting:** configurable per-endpoint throttling via Bucket4j backed by Redis, so limits are shared across instances; buckets expire via Redis TTL. Behind the Vercel proxy the client IP comes from `X-Forwarded-For` only when the request carries a shared proxy secret, so it cannot be spoofed by calling the backend directly.
- **Reduced account enumeration:** login, password reset and resend-verification answer the same way whether or not the account exists; a Google-only account gets its sign-in hint by email. Registration and email change still report that an address is taken.
- **Single-use tokens:** email verification, password reset and email change tokens are consumed atomically; changing or resetting the password revokes pending reset and email change requests.
- **Token revocation trade-off:** if Redis is unavailable, the JWT blacklist check fails open so that signed-in users are not locked out. A logged-out token can then work until it expires; password, email and role changes are still enforced through the token version stored in the database.
- **Upload validation:** product images are checked by file signature (JPEG/PNG/WebP magic bytes), not only by the declared content type.
- **Security hardening:** CSP/HSTS/X-Frame-Options headers (Nginx in Docker Compose, `vercel.json` on Vercel), Dependabot version updates across npm/Gradle/GitHub Actions/Docker, authenticated WebSocket subscriptions.
- **Auth:** JWT + Google OAuth2 login, email verification required before account access, BCrypt password hashing, current password required to change email.

---

## Tech Stack

### Backend

| Technology                    | Purpose                                        |
| :---------------------------- | :--------------------------------------------- |
| Java 21, Spring Boot 4        | Application framework                          |
| Spring Security, Google OAuth2 Client, jjwt | Authentication and authorization (JWT in httpOnly cookie) |
| Spring Data JPA / Hibernate   | Persistence                                    |
| PostgreSQL 16, Flyway         | Database and schema migrations                 |
| Redis 7                       | Cache, JWT blacklist, rate-limit buckets       |
| Bucket4j                      | Rate limiting                                  |
| MapStruct                     | DTO mapping                                    |
| WebSocket / STOMP             | Real-time order status updates                 |
| Stripe                        | Online payments                                |
| Brevo                         | Transactional email (HTTP API via `RestClient`) |
| Cloudinary                    | Image storage                                  |
| Spring AOP, Spring Scheduling | Audit logging, rate limiting, scheduled cleanup |
| JUnit 5, Mockito, Testcontainers, ArchUnit | Testing                           |

### Frontend

| Technology                    | Purpose                                        |
| :---------------------------- | :--------------------------------------------- |
| React 19, TypeScript          | UI                                             |
| Vite                          | Build and dev server                           |
| React Router                  | Routing                                        |
| Axios                         | HTTP client                                    |
| STOMP.js, SockJS              | Real-time order tracking                       |
| dnd-kit                       | Drag-and-drop in the admin panel               |
| CSS Modules                   | Component-scoped styles                        |
| Vitest, React Testing Library | Testing                                        |

### DevOps & Tools

| Technology     | Description                   |
| :------------- | :----------------------------- |
| Docker         | Containerization                |
| Docker Compose | Multi-container orchestration  |
| Prometheus     | Metrics collection              |
| Grafana        | Metrics dashboards              |
| GitHub Actions | CI/CD pipeline                  |
| Render / Vercel / Neon / Upstash | Free-tier cloud deployment (backend / frontend / PostgreSQL / Redis) |

---

## Getting Started

### Option 1: Docker Setup (Recommended)

```bash
git clone https://github.com/AntonBas/sushi-shop.git
cd sushi-shop
cp .env.example .env
docker compose up -d
```

`.env` holds the values listed in [`.env.example`](.env.example).

| Service     | URL                                   |
| ----------- | ------------------------------------- |
| Frontend    | http://localhost:5173                 |
| Backend API | http://localhost:8080                 |
| Swagger     | http://localhost:8080/swagger-ui.html |

Monitoring (Prometheus at http://localhost:9090, Grafana at
http://localhost:3000) and an ngrok tunnel for Stripe webhooks run with
`docker compose --profile dev up -d`. Grafana starts with Prometheus already
connected and a "Sushi Backend" dashboard (HTTP traffic, JVM, DB pool, cache, logs).

Swagger UI is available in the `local` and `docker` profiles and disabled in `prod`.

### Option 2: Local Development Setup

Backend and frontend run on the host, Postgres and Redis in Docker.

**Backend**

```bash
cp .env.example .env
```

```bash
docker compose up -d postgres redis
cd backend
./gradlew bootRun
```

`bootRun` uses the `local` Spring profile and runs from the repository root, so the
backend reads the root `.env` directly. In IntelliJ, set the run configuration's
working directory to the repository root and the active profile to `local`.
Backend: http://localhost:8080.

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173. Vite proxies `/api`, `/ws`, `/oauth2`
and `/login/oauth2` to the backend.

### Cloud Deployment (Free Tier)

Frontend and backend run on different domains. REST calls stay same-origin
through a Vercel rewrite of `/api/*` to Render; the WebSocket connection and
Google OAuth login go to Render directly.

| Component  | Service                    |
| ---------- | --------------------------- |
| Frontend   | Vercel (root dir: `frontend`) |
| Backend    | Render — Free Web Service, Docker (root dir: `backend`) |
| PostgreSQL | Neon (free tier)             |
| Redis      | Upstash (free tier, TLS)     |
| Product images | Cloudinary (free tier) |

Configuration:
- **Render:** `SPRING_PROFILES_ACTIVE=prod` plus the "All profiles" and "prod"
  variables from [`.env.example`](.env.example)
- **Vercel:** `VITE_API_URL` points to the Render backend; `PROXY_SECRET` (same value as on
  Render) is added to proxied `/api` requests by a transform rule in `vercel.json`
- **Google OAuth:** `<Render URL>/login/oauth2/code/google` is an authorized redirect URI
- **Stripe:** the webhook targets `<Render URL>/api/payments/webhook`
- **Branches:** Render and Vercel both deploy production from `master`;
  `develop` builds Vercel preview deployments

Render's free tier sleeps after 15 minutes of inactivity, so the first
request after a pause can take up to a minute.

---

## Testing

Codebase is kept at zero warnings: ESLint runs with `--max-warnings 0` in CI
and the Java compiler runs with `-Werror` (unchecked operations, MapStruct
unmapped properties), so any warning fails the build. Code rules are
enforced automatically: Checkstyle (no wildcard or unused imports, no tabs,
no code comments), ESLint with
`jsx-a11y` (keyboard-accessible interactions), type-aware `no-unsafe-*`
rules (no `any` leaking from API responses or `JSON.parse`), `no-floating-promises` /
`no-misused-promises` (no unhandled rejections), `no-console`
and a no-comments rule, plus Knip for unused files, exports and dependencies.

### Backend

- **Unit tests:** JUnit 5 + Mockito — services, mappers, validators, aspects
- **Integration tests:** Testcontainers with real PostgreSQL and Redis — Flyway migrations, repository queries, full HTTP → service → database scenarios
- **Controller tests:** MockMvc — REST API endpoints
- **Rate limiting tests:** Bucket4j token bucket behavior
- **590+ tests, ~90% line / 76% branch coverage** (JaCoCo). Run `./gradlew jacocoTestReport`
  and open `backend/build/reports/jacoco/test/html/index.html`.

### Frontend

- **Unit/component tests:** Vitest + React Testing Library
- **Covered flows:** authentication and route guards, cart and checkout,
  live order updates over WebSocket, admin order status rules, reviews,
  list state in the URL
- **120+ tests**; coverage: `npm run test:coverage` (v8 provider), report at
  `frontend/coverage/index.html`

---

## CI/CD

GitHub Actions (`.github/workflows/ci.yml`) runs on pushes and PRs to `master`/`develop`: backend
build + Checkstyle + tests (Gradle), frontend lint + unused-code check + tests + build (ESLint, Knip, Vitest,
`tsc -b`, Vite), then builds both Docker images. The workflow itself does not deploy: Render and Vercel
deploy `master` through their Git integrations, and the stack can also be self-hosted with
`docker compose up -d` (see [Getting Started](#getting-started)).

---

## Test Users

Created on startup with `SEED_DEMO_USERS=true`, local environment only.

| Role    | Email             | Password |
|---------|-------------------|----------|
| User    | user@test.com     | user     |
| Admin   | admin@test.com    | admin    |
| Courier | courier@test.com  | courier  |

---

## License

[MIT](LICENSE)