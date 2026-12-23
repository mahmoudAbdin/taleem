# 0005. API designed for web and future mobile clients

- **Date:** 2026-12-21
- **Status:** Accepted

## Context
A mobile app is planned. Mobile releases stay installed for months and can't be updated instantly, browsers and apps authenticate differently, and mobile networks are slower.

## Decision
- Versioned URLs: `/api/v{n}/...`, v1 by default; breaking changes go to a new version.
- An OpenAPI contract (`/api/docs-json`) describes every endpoint; clients are generated from it.
- Bearer-token authentication with per-device refresh tokens, not browser-only cookies. *(Changed for the website by [ADR 0010](0010-login-and-account-security.md): cookie sessions there, bearer tokens for mobile.)*
- Paginated lists, signed URLs for video/audio, one error shape with stable codes.
- Business logic stays in the API, never in the Next.js app, so web and mobile behave the same.

Full rules: [API conventions](../architecture/api-conventions.md).

## Consequences
- `apps/api/src/setup-app.ts` applies prefix, versioning, CORS and OpenAPI for the app and the tests.
- Payments must allow for app store rules on in-app subscriptions (to be decided).
