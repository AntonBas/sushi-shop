# Sushi Shop

An online sushi delivery shop. Customers browse the menu, order, pay by card and follow the order status live. Staff manage products, promotions and orders from an admin panel.

![Java](https://img.shields.io/badge/Java-21-orange)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.2.0-green)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue)
![React](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-6-blue)
![Docker](https://img.shields.io/badge/Docker-✓-blue)
![CI](https://github.com/AntonBas/sushi-shop/workflows/CI/badge.svg)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

**[Live demo](https://sushi-bas-shop.vercel.app)**: sign in with Google to try an order. It runs on free hosting, so the first request may take up to a minute while the backend wakes up.

## Watch the demo

[![Sushi Shop demo](https://img.youtube.com/vi/RCVogRldj4Q/maxresdefault.jpg)](https://www.youtube.com/watch?v=RCVogRldj4Q)

[Watch the video on YouTube](https://www.youtube.com/watch?v=RCVogRldj4Q)

## Screenshots

An order from the menu to the admin panel: product page, cart, checkout, the customer's order list, and the admin view where the order is moving to Cooking.

![Order flow](docs/images/order-flow.gif)

| Home | Menu |
| :---: | :---: |
| ![Home page](docs/images/home.jpg) | ![Menu with categories and search](docs/images/menu.jpg) |

| Admin: orders | Admin: products |
| :---: | :---: |
| ![Admin orders with status actions](docs/images/admin-orders.jpg) | ![Admin products list](docs/images/admin-products.jpg) |

## Features

**For customers**

- **Menu:** categories, search, images, ratings and reviews. Only customers who received a product can review it.
- **Promotions:** discounts are applied automatically.
- **Ordering:** cart, checkout, and payment by card (Stripe) or on delivery.
- **Live tracking:** the order status updates on the page without a refresh.
- **Account:** email or Google sign-in, email verification, password reset and profile.
- **Emails:** verification, password reset and order confirmation.

**For staff**

- **Admin:** products with image upload and drag-and-drop ordering, promotions, orders, users and roles, and a history of admin actions.
- **Courier:** sees and updates orders, without access to products or promotions.

Three roles: **User**, **Admin** and **Courier**. Access is checked both in the API and in the interface.

## What makes it interesting

The project focuses on places where a shop can easily go wrong with money and data.

- **Payments are safe to repeat.** Stripe may send the same payment message more than once, or the server may crash halfway. A message is marked as done only after the database saves the result, so a payment is never lost and never counted twice.
- **Money does not get stuck.** If a payment arrives for an order that was cancelled or is already paid, it is refunded through Stripe automatically. Failed refunds are retried every 5 minutes, and the refund status is visible to the admin and the customer.
- **Customers never see false updates.** Live updates and emails are sent only after the database has saved the change, so nobody sees a status that is later rolled back.
- **Fast pages.** Repeated database queries are avoided with prepared fetching and indexes, and popular data is cached in Redis. The cache is cleared after the save, so old data does not come back.
- **Accounts are protected.** Login, password reset and verification answer the same way whether or not an account exists. One-time links work only once. Changing the password or role signs out old sessions.
- **Free-hosting friendly.** The promotion scheduler touches the database only when a promotion starts or ends, so the free database can sleep in between.

## Tech stack

| Part | Technology |
| :--- | :--- |
| Backend | Java 21, Spring Boot 4, Spring Security, Spring Data JPA, MapStruct |
| Database and cache | PostgreSQL 16 (Flyway migrations), Redis 7 |
| Real time | WebSocket / STOMP |
| Frontend | React 19, TypeScript, Vite, CSS Modules |
| Integrations | Stripe (payments), Google sign-in, Brevo (email), Cloudinary (images) |
| Tests | JUnit 5, Mockito, Testcontainers, ArchUnit, Vitest, React Testing Library |
| DevOps | Docker, GitHub Actions, Prometheus, Grafana, Render, Vercel, Neon, Upstash |

## How it works

```mermaid
flowchart LR
    Browser[React app] -->|REST| API[Spring Boot]
    Browser <-->|WebSocket| API
    API --> DB[(PostgreSQL)]
    API --> Redis[(Redis)]
    API <--> Stripe[Stripe]
    API --> Mail[Brevo email]
    API --> Images[Cloudinary]
    Jobs[Scheduled jobs] --> DB
    Jobs --> Stripe
```

It is one backend application, organised by feature: `order/`, `payment/`, `product/`, `promotion/`, `review/`, `audit/`, `admin/`, `user/`, `auth/`, `token/`, `mail/`, `file/`, `security/` and `shared/`. Each feature keeps its own entities, services, controllers and DTOs together. An architecture test (ArchUnit) fails the build if packages start depending on each other in a cycle.

The frontend follows the same split: `frontend/src/features/<feature>`.

## Testing

- **590+ backend tests**, about 90% line and 76% branch coverage (JaCoCo). Unit tests, MockMvc controller tests and integration tests with a real PostgreSQL and Redis (Testcontainers), including payment, refund and account security scenarios.
- **120+ frontend tests** (Vitest and React Testing Library): sign-in and route guards, cart and checkout, live order updates, admin order rules, reviews.
- **Zero warnings:** the Java compiler runs with `-Werror`, ESLint with `--max-warnings 0`. Checkstyle, ESLint rules (including accessibility and unhandled promises) and Knip (unused code) run in CI.

Coverage report: `cd backend && ./gradlew jacocoTestReport`, then open `backend/build/reports/jacoco/test/html/index.html`.

## Quick start

You need Docker.

```bash
git clone https://github.com/AntonBas/sushi-shop.git
cd sushi-shop
cp .env.example .env
docker compose up -d
```

Fill in the values in [`.env`](.env.example) before starting.

| Service | Address |
| :--- | :--- |
| Website | http://localhost:5173 |
| API | http://localhost:8080 |
| Swagger (API docs) | http://localhost:8080/swagger-ui.html |

Prometheus (http://localhost:9090), Grafana (http://localhost:3000) and an ngrok tunnel for Stripe webhooks start with `docker compose --profile dev up -d`.

**Development with hot reload** (backend and frontend on your machine, database and Redis in Docker; needs JDK 21 and Node 22.23.4 or newer):

```bash
docker compose up -d postgres redis
cd backend && ./gradlew bootRun
cd frontend && npm install && npm run dev
```

Test accounts are created only locally, with `SEED_DEMO_USERS=true`:

| Role | Email | Password |
| :--- | :--- | :--- |
| User | user@test.com | user |
| Admin | admin@test.com | admin |
| Courier | courier@test.com | courier |

## Deployment

The live demo uses free tiers: Vercel (frontend), Render (backend in Docker), Neon (PostgreSQL), Upstash (Redis) and Cloudinary (images). REST calls go through a Vercel rewrite, so the browser sees one domain. Render and Vercel deploy `master` through their Git integrations; `develop` builds Vercel previews. Render's free plan sleeps after 15 minutes without requests.

Server settings are listed in [`.env.example`](.env.example): use `SPRING_PROFILES_ACTIVE=prod` on Render, point the Stripe webhook to `<backend URL>/api/payments/webhook`, and add `<backend URL>/login/oauth2/code/google` as a Google redirect address.

## Branches and CI

- `master` is production, `develop` is development.
- GitHub Actions runs on every push and pull request: backend build with Checkstyle and tests, frontend lint, unused-code check, tests and build, then both Docker images. Dependabot opens update pull requests; the ones for `develop` merge automatically when checks pass.

## Security

Passwords are hashed with BCrypt, sessions use a JWT in an httpOnly cookie, and requests are rate limited per endpoint (Bucket4j on Redis). Uploaded images are checked by file signature, not only by the declared type. Security headers (CSP, HSTS, X-Frame-Options) are set. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Known limits

- If Redis is down, signed-out tokens are not rejected until they expire, so users are not locked out. Password, email and role changes still take effect through the token version in the database.
- Registration and email change still say when an address is already taken.
- The free hosting is slow after a pause: the first request can take up to a minute.

## License

[MIT](LICENSE)
