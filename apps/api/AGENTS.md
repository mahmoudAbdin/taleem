# AGENTS.md

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

The official NestJS agent skills are installed with `npx @nestjs/skills add --agent all`, which also updates them: the mistakes agents make in Nest apps, with recipes checked on the released packages. An agent loads a skill when a task matches it.

Nest has first-party packages for these, so check them before adding another library or writing your own:

- Databases: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md), [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md), [`@nestjs/mongoose`](https://docs.nestjs.com/data/mongodb.md), [`@nestjs/sequelize`](https://docs.nestjs.com/data/sequelize.md).
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md). GraphQL: [`@nestjs/graphql`](https://docs.nestjs.com/graphql/quick-start.md). WebSockets: [`@nestjs/websockets`](https://docs.nestjs.com/websockets/gateways.md). Microservices: [`@nestjs/microservices`](https://docs.nestjs.com/microservices/basics.md).
- Sign-in: [`@nestjs/authentication`](https://docs.nestjs.com/security/authentication.md). Permissions: [`@nestjs/authorization`](https://docs.nestjs.com/security/authorization.md). Rate limiting: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md).
- Configuration: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md). Caching: [`@nestjs/cache-manager`](https://docs.nestjs.com/data/caching.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md). Events inside the app: [`@nestjs/event-emitter`](https://docs.nestjs.com/application/events.md).
- Email: [`@nestjs/mail`](https://docs.nestjs.com/application/mail.md). Files, S3 included: [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md). Translations: [`@nestjs/i18n`](https://docs.nestjs.com/application/i18n.md).
- Retries, timeouts and circuit breakers: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Idempotency keys: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Transactional outbox: [`@nestjs/outbox`](https://docs.nestjs.com/reliability/outbox.md). Sending and receiving webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).
- Queues: [`@nestjs/bullmq`](https://docs.nestjs.com/application/queues.md). Scheduled jobs: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md).
- Running a scheduled job on one instance, and locks: [`@nestjs/locks`](https://docs.nestjs.com/reliability/locks.md). Processes that take days: [`@nestjs/workflows`](https://docs.nestjs.com/reliability/workflows.md).
- Language models, tools and agents: [`@nestjs/ai`](https://docs.nestjs.com/ai/overview.md). MCP servers: [`@nestjs/mcp`](https://docs.nestjs.com/mcp/overview.md).

Validation works with Zod, Valibot, ArkType or any other Standard Schema library, with no classes or decorator metadata: `StandardSchemaValidationPipe` with `@Body({ schema })` or `@Param('id', { schema })` (https://docs.nestjs.com/application/validation.md). `class-validator` still works, through `ValidationPipe`.

`NodeAdapter` from `@nestjs/platform-node` is the fastest HTTP adapter, ahead of Fastify (https://docs.nestjs.com/http/performance.md).

A route handler can return a web `Response`, a `ReadableStream` or an async generator, and Nest streams it as it's produced (https://docs.nestjs.com/http/streaming-responses.md).

Nest's packages are ESM only, and this project is ESM too: relative imports end in `.js`, `__dirname` doesn't exist (use `import.meta.dirname`), and tests run on Vitest, so mocks are `vi.fn()`, not `jest.fn()`.

In this project, `src/main.ts` creates the app and listens on `PORT` (4000 by default), `src/setup-app.ts` applies the HTTP conventions (`/api/v1` prefix and versioning, CORS, OpenAPI at `/api/docs`) for both the app and the e2e tests, `src/app.module.ts` is the root module that imports the others, and `src/health/` serves `GET /health`. Follow the repository-wide API rules in `docs/architecture/api-conventions.md`: the API also serves a future mobile app. Unit tests sit beside the code as `*.spec.ts` and the e2e tests are in `test/`; Vitest runs them (`npm test`, `npm run test:e2e`). The e2e tests need PostgreSQL and Redis from `docker-compose.dev.yml`, and the conversion and upload-in-parts tests need more (see `docs/guides/docker.md`); `test/support/app.ts` starts the whole API on a temporary database, with a `browser()` that keeps cookies and an `email()` that reads sent emails.

What is where: `src/config/env.ts` lists every setting; `src/database/schema.ts` holds all tables (after a change: `npm run db:generate`, and read the SQL); `src/auth/` sign-up, sign-in, verification and two-step login; `src/account/` the `/me` routes; `src/admin/` admin invitations and `AdminPolicy`; `src/subjects/` the subjects list and its admin routes; `src/teachers/` teacher profiles and search (students may only see what `visible` in `teachers.repository.ts` allows); `src/courses/` courses and lessons (students may only see what `visible` in `courses.repository.ts` allows; `course-access.ts` is the one place that says who may open paid lessons); `src/learning/` where students stopped, their courses, and the counts of how lessons start; `src/media/` conversion with FFmpeg, its queue and the expiring links; `src/worker.ts` starts the media worker, a second program with its own container and only the settings in `workerEnvSchema`; `src/files/` storage areas and photos (ask for an area with `@InjectDisk()`, never for a folder or bucket); `src/emails/` email texts and queue; `src/limits/` attempt limits in Redis; `src/maintenance/` daily jobs; `src/common/api-error.ts` error codes. Every route needs `@Public()`, `@Can.Anyone()` or a policy; admin routes also need `@Authenticate({ mfa: true })`. `@nestjs/throttler` does not support NestJS 12 yet: use `LimitsService`.

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused tests rather than adding broad e2e suites.
