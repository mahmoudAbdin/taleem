# API conventions

The Taleem API serves the **website now** and a **mobile app later**. Every endpoint follows these rules so the mobile app can be added without changing the API. Decision record: [ADR 0005](../decisions/0005-api-ready-for-mobile-clients.md).

## 1. URLs and versions

- Every route is under **`/api/v{n}/`**, e.g. `GET /api/v1/courses`. Version 1 is the default, so a controller needs nothing extra to be in v1.
- A **breaking change** (removing or renaming a field, changing a type or meaning) goes into a **new version** (`/api/v2/...`) while the old one keeps working. Old mobile app releases stay installed on phones for months, so old versions are retired only on a planned date.
- Adding a new optional field or a new endpoint is not breaking and stays in the current version.
- **Exception:** `GET /health` is at the root, unversioned, for Docker and load balancers.
- Set up in [`apps/api/src/setup-app.ts`](../../apps/api/src/setup-app.ts).

## 2. The OpenAPI contract is the source of truth

- Swagger UI: `/api/docs`. Machine-readable contract: `/api/docs-json`.
- Every endpoint documents its request and response shapes (`@nestjs/swagger` decorators or schemas), so web and mobile API clients can be **generated** from the contract instead of hand-written.
- Controllers return plain response objects (DTOs), never database rows.

## 3. Authentication (to be built)

- Clients send **`Authorization: Bearer <access token>`**. This works the same for browsers and mobile apps; we don't rely on browser-only cookies.
- Short-lived access token plus a long-lived **refresh token** that can be revoked per device (each phone or browser is a session the user can sign out of).
- Exact design (JWT library, token storage on web) is decided by the architect during BMAD planning and recorded as an ADR.

## 4. Mobile-friendly responses

- **Pagination** on every list endpoint (`?limit=&cursor=`), never unbounded lists: mobile networks are slow.
- **Media** (video and audio lessons) is never streamed through the API. The API returns a **short-lived signed URL** to the storage or streaming service, which the web player and mobile player both use. Adaptive streaming (HLS) suits mobile networks.
- **Errors** use one JSON shape for every endpoint (to be fixed when the first feature endpoint is built) with a stable machine-readable `code`, so apps can show translated messages.
- Dates in ISO 8601 UTC; money as integer minor units plus currency code (e.g. `{ "amount": 4900, "currency": "AED" }`).

## 5. Payments (to be decided)

Mobile app stores have their own rules for selling digital subscriptions inside an app (Apple In-App Purchase, Google Play Billing). The subscription model must allow for that. To be settled with the architect before payments are built.

## 6. CORS

- Browsers need CORS; native mobile apps don't.
- Allowed browser origins come from `CORS_ORIGINS` (comma-separated). Default: `http://localhost:3000`.
