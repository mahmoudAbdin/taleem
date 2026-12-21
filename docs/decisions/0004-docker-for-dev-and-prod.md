# 0004. Docker for development and production

- **Date:** 2026-12-21
- **Status:** Accepted

## Context
Every developer and the production server should run the same environment. Databases and other services will be added later.

## Decision
- One Dockerfile per app, multi-stage: `dev` target (source mounted, hot reload) and `runtime` target (small image, non-root user).
- `docker-compose.dev.yml` for development, `docker-compose.yml` for a production-like stack.
- Base image `node:24-alpine`.

## Consequences
- Build context is the repo root (shared lockfile).
- On Windows, file watching through mounts needs polling (configured in the dev compose file).
- Alpine lacks glibc, so oxlint's `--type-aware` mode can't run in the container; revisit (e.g. `node:24-slim`) if we need it there.
- New services (database, cache, storage) are added to both compose files.
