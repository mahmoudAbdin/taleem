# 0002. NestJS for the backend

- **Date:** 2026-12-21
- **Status:** Accepted

## Context
The platform needs a structured REST API with auth, subscriptions, media and search, maintained over years.

## Decision
NestJS 12 with TypeScript (strict, ESM), Express adapter, Vitest for tests. Lives in `apps/api`.

## Alternatives
Express or Fastify alone (less structure), Next.js API routes (ties the backend to the website, bad for a mobile app).

## Consequences
- Modules per feature, dependency injection, first-party packages for config, auth, OpenAPI.
- The NestJS CLI added the `@nestjs/observe` hosted telemetry service by default; we removed it (see dev log, step 3). Monitoring will be a separate decision.
