# Taleem — instructions for AI agents and developers

Taleem is an online courses platform (teachers publish video/audio courses, students subscribe). Start with [README.md](README.md) and [docs/README.md](docs/README.md).

## Documentation rule (required)

**Every step is documented.** A change is not finished until:

1. A new entry is added at the **top** of [docs/dev-log.md](docs/dev-log.md) with: date, what changed, why, the commands used, and how it was checked (plus any problem found and how it was fixed).
2. Any choice between real alternatives has a new ADR in [docs/decisions/](docs/decisions/) and a row in its README table.
3. Guides and convention pages affected by the change ([docker.md](docs/guides/docker.md), [api-conventions.md](docs/architecture/api-conventions.md), README) are updated in the **same commit**.

## Project rules

- **API serves web and mobile.** Follow [docs/architecture/api-conventions.md](docs/architecture/api-conventions.md): `/api/v{n}` routes, OpenAPI for every endpoint, cookie sessions for the website and bearer tokens for mobile ([rules](docs/architecture/accounts-and-security.md)), no business logic in the Next.js app.
- **Docker is the standard runtime.** New services (database, cache, storage) go into both `docker-compose.yml` and `docker-compose.dev.yml`, documented in the Docker guide.
- **Install dependencies from the root**: `npm install <pkg> -w apps/api` or `-w apps/web`.
- **Screens are designed in code.** There is no screen design step before development. Build each screen directly in `apps/web` following [docs/branding/DESIGN.md](docs/branding/DESIGN.md) (exact values) and the [brand guide](docs/branding/taleem-brand-guide.pdf): Arabic right-to-left and phone width first, then English and desktop. If a needed rule is missing, add it to DESIGN.md in the same commit.
- **Planning uses BMAD** ([docs/guides/bmad.md](docs/guides/bmad.md)); planning documents are saved under `docs/`.
- App-specific notes: [apps/api/AGENTS.md](apps/api/AGENTS.md), [apps/web/AGENTS.md](apps/web/AGENTS.md).
