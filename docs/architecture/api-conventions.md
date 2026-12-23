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
- Input is checked with Zod schemas, `@Body({ schema })`, which also document the request. `responseSchema()` does the same for replies.
- Controllers return plain response objects (DTOs), never database rows.

## 3. Authentication

- Users sign up and log in with **email and password**, then verify the email with a **6-digit code or a link** ([ADR 0006](../decisions/0006-email-password-sign-up.md)). Both go through the API, so web and mobile clients can use either.
- **Website:** a session kept in the database, with its ID in a protected cookie. **Mobile app:** `Authorization: Bearer <access token>`, plus a refresh token. Every endpoint will accept either, so no feature depends on the browser. **Built now:** the website session. Bearer tokens are added with the mobile app.
- Each phone or browser is a session the user can see and sign out of.
- Every route needs sign-in unless it is marked `@Public()`, and is refused unless it says who may use it: `@Can.Anyone()` for any signed-in person, or `@Can(SomePolicy, 'action')`.
- Changes sent from a website that is not in `CORS_ORIGINS` are refused.
- Full rules: [Accounts, login and security](accounts-and-security.md) ([ADR 0010](../decisions/0010-login-and-account-security.md)).

## 4. Mobile-friendly responses

- **Pagination** on every list endpoint (`?limit=&cursor=`), never unbounded lists: mobile networks are slow.
- **Media** (video and audio lessons) is never streamed through the API in production (development uses [local storage](media-and-performance.md#development-and-production-storage)). The API returns a **short-lived signed URL** to the storage or streaming service, which the web player and mobile player both use. Adaptive streaming (HLS) suits mobile networks.
- **Errors** use one JSON shape: `{ "statusCode", "message", "errorCode", "details" }`. Apps translate the stable `errorCode`; `message` is English, for developers. `details` holds extras such as `retryAfter` in seconds. All codes are in [`api-error.ts`](../../apps/api/src/common/api-error.ts). Plain input mistakes (400) have no `errorCode`.
- Dates in ISO 8601 UTC; money as integer minor units plus currency code (e.g. `{ "amount": 4900, "currency": "AED" }`).

## 5. Payments (to be decided)

Mobile app stores have their own rules for selling digital subscriptions inside an app (Apple In-App Purchase, Google Play Billing). The subscription model must allow for that. To be settled with the architect before payments are built.

## 6. CORS

- Browsers need CORS; native mobile apps don't.
- Allowed browser origins come from `CORS_ORIGINS` (comma-separated). Default: `http://localhost:3000`.
