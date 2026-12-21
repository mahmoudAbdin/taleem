# Development log

Every step taken on Taleem, newest first. Each entry says **what** was done, **why**, the **commands** used, and **how it was checked**.

---

## 2026-12-21 — Step 8: PRD for Taleem v1 (John, product manager)

**Why:** The brief says why and for whom; the architect and product owner need the contract the epics build under: outcomes, rules nobody may break, shared data, and how the work splits.

**What changed**
- Created the BMAD initiative **`initiative-taleem-v1`** ([docs/initiative-taleem-v1/](initiative-taleem-v1/initiative-taleem-v1.md)) and made it active (`_bmad/custom/config.user.toml`, personal and git-ignored).
- Wrote the [PRD](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md) with John (`bmad-agent-pm`) on BMAD's **Initiative PRD** template, and an [epics PDF](initiative-taleem-v1/prd-taleem-v1/taleem-v1-epics.pdf).
- Decisions made in the session:
  - **Six epics:** E01 Accounts, E02 Teacher profiles and search, E03 Course publishing, E04 Learning, E05 Subscriptions and payments (including monthly payouts and payment support), E06 Teacher approval and moderation.
  - **Build order:** teacher side first (E01 → E02 → E03 → E06), then E05 → E04. First epic: E01.
  - **Plans:** each teacher chooses whether a subscription covers one course or all of their courses.
  - **Languages:** Arabic and English from the start.
  - **Sign-up:** phone number verified by SMS. **Teacher approval:** ID check and a sample lesson.
  - **Money:** teacher gets 70% of the full price (Taleem's 30% covers provider fees), paid monthly.
  - **Privacy:** students can opt out of being shown to teachers who see profile viewers.
  - **OKRs** judged by investors at the end of the first exam season: teachers publishing (20 / 50 / 150), paying students (500 / 2,000 / 10,000), teachers out-earning a school contract (30% / 50% / 80%), renewal (40% / 60% / 75%), lessons that play (95% / 98% / 99.5%).
  - **Never:** ad-funded free videos, selling student data, payments outside Taleem, live-class tools.
  - **Team:** one developer with AI agents; no launch date.
- 12 invariants (INV-1..12), 10 shared nouns, 3 outside systems (payment provider, media service, SMS), 4 journeys, 8 capabilities, 8 open decisions with owners.

**Checked:** BMAD spec lint: 0 findings. An independent fresh-reader review found the original build order impossible (admin epic held payouts, which need payments); fixed by moving payouts and payment support into E05 and making E06 approval and moderation. Also aligned OKR epic lists, restored basic student profiles and search by teacher/course from the brief, and added invariants for hidden unapproved teachers, fees from Taleem's share, and content ownership.

---

## 2026-12-21 — Step 7: BMAD project setup and refined product brief (Mary, analyst)

**Why:** The brief described *what* Taleem does but not *why*, *for whom*, or what success means. The next agent (John, the PM) needs that to write the PRD.

**What changed**
- Ran BMAD project setup: created `_bmad/` (shared scripts and `config.toml`). Answers: project name `Taleem`, output folder `docs/` (instead of `_bmad-output/`), no design system yet, repo topology `monorepo`. Personal state files (`*.user.toml`) are git-ignored.
- Rewrote [project-brief.md](project-brief.md) with Mary (`bmad-agent-analyst`) using BMAD's **Product Brief** template. Decisions made in the session:
  - **Market:** Sudan, aiming to become the national learning platform.
  - **First users:** Sudan Certificate students and their subject teachers; other levels and university later.
  - **Business model:** 30% platform commission on every subscription.
  - **Payments:** local Sudanese payment providers (which ones: open).
  - **Today's alternative:** teachers sell paid courses through contracts with individual schools, not free content on YouTube.
  - **Constraint:** unreliable, expensive internet, so audio and low-data playback come first; offline downloads later.
  - **Later features:** paid online exams, printed books delivery, offline practice assignments, Teacher Premium, mobile app.
  - **Success (first exam season):** 50 teachers with full courses, 2,000 paying students, teachers earning more than a school contract.
  - **Stage:** self-funded; funding later.

**Commands**
```powershell
uv run --no-cache .claude/skills/bmad/scripts/setup.py --project-root . --skill .claude/skills/bmad --root .claude/skills --module-answers <answers.toml>
```

**Checked:** brief has no open sections or placeholders; two assumptions (war impact, parents paying) and the open questions are listed for the PM.

---

## 2026-12-21 — Step 6: Documentation set and the "document every step" rule

**Why:** The project rule is that every step is documented, so anyone (person or AI agent) can see what was done, why, and how to repeat it.

**What changed**
- Root `README.md`: what Taleem is, layout, quick start with and without Docker, links.
- `docs/README.md`: index of all documentation and how to keep it current.
- `docs/dev-log.md` (this file): steps 1 to 6 written up.
- `docs/decisions/`: ADRs 0001 to 0005 (BMAD, NestJS, Next.js and monorepo, Docker, mobile-ready API).
- `docs/architecture/api-conventions.md`: rules every endpoint follows for web and mobile clients.
- `docs/guides/docker.md` and `docs/guides/bmad.md`.
- `docs/project-brief.md`: added the future mobile app, Docker, and mobile open questions.
- Root `AGENTS.md` (read by AI agents; `CLAUDE.md` points to it) with the required documentation rule and project rules. `apps/api/AGENTS.md` updated for the new API structure.

**Checked:** all links between docs resolve to existing files.

---

## 2026-12-21 — Step 5: Make the API ready for web and mobile clients

**Why:** A mobile app is planned. Installed mobile apps can't be force-updated, so the API must be versioned and fully described by a contract from day one. See [ADR 0005](decisions/0005-api-ready-for-mobile-clients.md).

**What changed**
- New `apps/api/src/setup-app.ts`, used by `main.ts` and by the e2e tests:
  - All routes under `/api/v{n}/...` (URI versioning, default version `1`).
  - `/health` stays at the root, unversioned, for Docker and load balancers.
  - CORS allowed origins come from the `CORS_ORIGINS` environment variable.
  - OpenAPI (Swagger) docs: UI at `/api/docs`, JSON contract at `/api/docs-json`, with Bearer-token auth declared.
  - Graceful shutdown hooks enabled.
- Replaced the sample "Hello World" controller and service with `src/health/health.controller.ts`.
- The API listens on port **4000** (Next.js keeps 3000) and on `0.0.0.0` so it works inside a container.
- Added `apps/api/.env.example`.
- Rewrote `test/app.e2e-spec.ts` to check the health route, the OpenAPI contract and CORS. Added `src/health/health.controller.spec.ts`.

**Commands**
```powershell
npm install @nestjs/swagger -w apps/api
```

**Checked:** build passes, unit test (1) and e2e tests (3) pass, lint clean. In Docker: `/health` returns `{"status":"ok"}`, `/api/docs` returns 200, `/api/docs-json` returns the contract, `/` returns 404 as expected.

**Known issue:** `npm run lint` in `apps/api` can't run on this Windows machine because an Application Control policy blocks oxlint's native binary. Run lint inside the dev container instead (see [Docker guide](guides/docker.md#running-tools-inside-the-containers)).

---

## 2026-12-21 — Step 4: Docker setup

**Why:** Same environment on every machine and in production. See [ADR 0004](decisions/0004-docker-for-dev-and-prod.md).

**What changed**
- `apps/api/Dockerfile` and `apps/web/Dockerfile`: multi-stage builds from the repo root, with a `dev` target (hot reload) and a `runtime` target (small production image running as the non-root `node` user).
- `apps/web/next.config.ts`: `output: "standalone"` so the web image carries only what the server needs; optional file-watch polling, switched on only by `WATCH_POLL_INTERVAL_MS`.
- `docker-compose.yml`: production-like stack. The API has a health check; web waits until the API is healthy.
- `docker-compose.dev.yml`: dev stack that mounts the source code into the containers and polls for file changes (needed on Windows).
- `.dockerignore`.

**Commands**
```powershell
docker compose build
docker compose up -d
docker compose -f docker-compose.dev.yml up -d --build
```

**Problems found and fixed while testing**
- API dev container crashed with `EBUSY: rmdir '/repo/apps/api/dist'`: `dist` was mounted as a separate volume, which Nest can't delete. Removed that volume.
- Edits on Windows didn't reload inside containers. API: set `TSC_WATCHFILE` / `TSC_WATCHDIRECTORY` to polling. Web (Turbopack): set `watchOptions.pollIntervalMs` through `WATCH_POLL_INTERVAL_MS`.

**Checked:** both stacks start; API and web answer; editing a file on the host reloads both apps in the dev stack; the API container reports `healthy`. Image sizes: api ≈ 270 MB, web ≈ 290 MB.

---

## 2026-12-21 — Step 3: Removed NestJS Observe telemetry

**Why:** The NestJS CLI added `@nestjs/observe`, a third-party hosted monitoring service, without being asked. We don't want an external service wired in before we choose one.

**What changed:** removed the module from `app.module.ts` and `main.ts`, uninstalled the package, removed its sections from `apps/api/AGENTS.md` and `apps/api/README.md`. Also stopped tracking `*.tsbuildinfo` build cache files in git.

**Commands**
```powershell
npm uninstall @nestjs/observe -w apps/api
```

**Checked:** API builds, tests pass.

---

## 2026-12-21 — Step 2: Scaffolded backend and frontend

**Why:** Chosen stack: NestJS backend, Next.js frontend, in one repository. See [ADR 0002](decisions/0002-nestjs-backend.md), [ADR 0003](decisions/0003-nextjs-frontend-and-monorepo.md).

**What changed**
- `apps/api`: NestJS 12 (ESM, strict TypeScript, Vitest, oxlint).
- `apps/web`: Next.js 16 (App Router, TypeScript, Tailwind CSS 4, ESLint, `src/` folder).
- Root `package.json` with npm workspaces (`apps/*`) and scripts `dev:api`, `dev:web`, `build`. One root `package-lock.json`.
- Root `.gitignore`. Git repository on branch `main`.
- `docs/project-brief.md` with the product idea.

**Commands**
```powershell
npx @nestjs/cli@latest new api --directory apps/api --package-manager npm --skip-git --strict
npx create-next-app@latest apps/web --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --disable-git --yes
npm install
git init -b main
```

**Checked:** both apps build.

---

## 2026-12-21 — Step 1: Installed the BMAD Method

**Why:** We plan and build with BMAD's AI agents (analyst, PM, architect, UX, product owner, developer). See [ADR 0001](decisions/0001-bmad-method.md) and the [BMAD guide](guides/bmad.md).

**What changed:** BMAD Method 7.2.1 (Core Tools + Method module) installed for Claude Code as skills in `.claude/skills/` (`bmad-*`); `skills-lock.json` records the installed skills.

**Commands**
```powershell
npx bmad-method@latest install --directory . --modules method --tools claude-code --yes --no-telemetry --copy
```

**Checked:** installer reported success; BMAD skills are available in Claude Code.
