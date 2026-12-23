# Development log

Every step taken on Taleem, newest first. Each entry says **what** was done, **why**, the **commands** used, and **how it was checked**.

---

## 2026-12-23 — Step 17: E01 Accounts built

**Why:** E01 is the first epic; everything else needs accounts.

**What changed**
- **Services:** PostgreSQL 18, Redis 8 and Mailpit (test email inbox) in both Docker files; a `migrate` step in the production-like one; `.env.example` files. See the [Docker guide](guides/docker.md).
- **API:** sign-up as student or teacher, verification by 6-digit code or link, login, password reset, profile, email and password change, signed-in devices, admin invitations, two-step login for admins, attempt limits, emails in Arabic and English through a queue, daily deletion of accounts unverified for 30 days. Rules: [accounts and security](architecture/accounts-and-security.md).
- **Website:** start page, sign-up, verify email, login with second step, forgotten and new password, my account, admin join and admin invitations, in Arabic (right-to-left) and English. The create-next-app page is gone. Languages: [ADR 0011](decisions/0011-website-languages.md).
- **Conventions:** the error shape is fixed, and role rules are described, in the [API conventions](architecture/api-conventions.md). New form rules in [DESIGN.md](branding/DESIGN.md).

**Commands**

```powershell
npx -y npm@11 install @nestjs/authentication @nestjs/authorization @nestjs/bullmq @nestjs/config @nestjs/drizzle @nestjs/mail bullmq drizzle-orm@1.0.0-rc.6 ioredis pg zod @zxcvbn-ts/language-common -w apps/api
```

```powershell
npm run db:generate -w apps/api -- --name accounts
```

```powershell
npm run test:e2e -w apps/api
```

**Checked**
- 7 unit and 53 end-to-end tests pass against real PostgreSQL and Redis, including NestJS's own store tests with requests racing each other. Lint (in the container), types and both builds are clean.
- By hand in the browser: sign-up, code and link verification, login, password reset, email change and sign-out in Arabic at phone width and desktop; admin join, authenticator setup, recovery-code login and invitation in English at desktop width.
- The production-like stack, started from empty: migration, sign-up, emails and the first-admin command.

**Problems found and fixed**
- In Docker no email was sent: the mail package refuses unencrypted connections except to `localhost`. Mailpit is now the only exception.
- `db:migrate` and `admin:invite` rebuilt `dist` and broke a running dev API. They now build into `dist-tools`.
- Next.js keeps earlier pages alive, so one person's data could show to the next on a shared phone. Signing in, up or out now loads a fresh page.
- The guide's `down -v` after adding a package would have deleted the database. It now removes only the `node_modules` volumes.
- `npm install` with npm 10 damaged the lockfile; npm 11 is needed. `@nestjs/throttler` does not support NestJS 12, so the limits are our own.

**Not done:** no real email service or domain yet, no test on real phones or in Sudan, no bearer tokens (they come with the mobile app). Drizzle is a release candidate (1.0.0-rc.6), pinned exactly: move to 1.0 when it is out.

---

## 2026-12-23 — Step 16: Login and account security settled

**Why:** E01 Accounts is built first and needed limits, sessions, admin accounts and email decided.

**What changed**
- New [accounts, login and security design](architecture/accounts-and-security.md) and [ADR 0010](decisions/0010-login-and-account-security.md).
- **Changed from the earlier plan:** the website uses cookie sessions instead of bearer tokens, because a lost refresh reply on a weak connection can sign students out. Mobile still uses bearer tokens. Updated in [AGENTS.md](../AGENTS.md), [API conventions](architecture/api-conventions.md) and ADR 0005.
- [PRD](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md) 1.8.0: admins join by invitation; OQ-5 partly settled; new OQ-9 on students under 18. Epics PDF rebuilt from its HTML with headless Edge.

**Checked:** package features, NIST rules and email prices read on their own pages; links resolve. **Not checked:** nothing is built. The refresh-token, two-step login and recovery-code details came from an automatic summary of the NestJS page, so confirm them when coding E01.

---

## 2026-12-23 — Step 15: Screens are built in code from the design guide

**Why:** The founder decided not to design screens before development. The design guide is enough to build from.

**What changed:** new rule in [AGENTS.md](../AGENTS.md); the planned order in the [BMAD guide](guides/bmad.md) no longer has a screen design step. The draft home, lesson and sign-up screens on the design canvas are examples only, not requirements.

**Checked:** links resolve.

---

## 2026-12-23 — Step 14: PostgreSQL chosen as the database, with Drizzle

**Why:** Accounts (E01) are built first and need a database.

**What changed:** new [ADR 0009](decisions/0009-postgresql-database.md): PostgreSQL 18 through Drizzle (`@nestjs/drizzle`), with rules for money, IDs, migrations and Arabic search. The [media and performance design](architecture/media-and-performance.md) now points to it.

**Checked:** links resolve. **Not done yet:** nothing is installed. PostgreSQL goes into the Docker files when E01 starts. Open: production hosting.

---

## 2026-12-23 — Step 13: Storage made configurable: local folder in development, R2 in production

**Why:** Development should work without a Cloudflare account, using a folder on the app server.

**What changed**
- [Media and performance design](architecture/media-and-performance.md#development-and-production-storage): the `STORAGE_DRIVER` setting (`local` or `r2`), all settings, the rules, and what local storage cannot test.
- [ADR 0008](decisions/0008-media-storage-and-streaming.md) and [API conventions](architecture/api-conventions.md) updated to match.
- `apps/api/storage/` added to `.gitignore` and `.dockerignore`, so uploaded files are never committed or built into an image.

**Checked:** the `@nestjs/storage` documentation describes both drivers, named storage areas and signed links on both; upload in parts is S3 only. **Not built yet:** the settings go into `.env.example`, the Docker files and the Docker guide with the code, in E02.

---

## 2026-12-23 — Step 12: Cloudflare R2 approved; photo and ID document storage added

**Why:** The founder approved the media design and asked for photos and ID documents to be covered.

**What changed**
- [ADR 0008](decisions/0008-media-storage-and-streaming.md) is **Accepted**; the [PRD](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md) (1.7.0) marks OQ-4 as settled, with three checks left before E03.
- [Media and performance design](architecture/media-and-performance.md), new section 6: four separate buckets, public photos with hidden details removed, and private ID documents with 5-minute links, a record of every view, and automatic deletion.

**Checked:** links in the changed files resolve. **Still open:** how long to keep ID documents (proposed: 30 days after the decision). No Cloudflare account exists and nothing is built.

---

## 2026-12-23 — Step 11: Media and performance design (Winston, architect) — proposed

**Why:** Video and audio for many students is the heaviest part of Taleem, and PRD OQ-4 must be settled before E03.

**What changed**
- New [media and performance design](architecture/media-and-performance.md): uploading, conversion, streaming, speed targets, load and cost.
- New [ADR 0008](decisions/0008-media-storage-and-streaming.md), status **Proposed**. The PRD still lists OQ-4 as open until it is approved.

**Checked:** prices, limits and terms read on the providers' own pages; costs calculated by script from the assumptions in the document. **Not tested:** nothing has been built, and no service has been tried from inside Sudan.

---

## 2026-12-23 — Step 10: Logo, brand guide and sign-up designs (Sally, UX designer)

**Why:** Screens need one agreed look before they are built. See [ADR 0007](decisions/0007-brand-and-visual-direction.md).

**What changed**
- Seven logo and design options drawn; the founder chose **option 6**: an open book with the two dots of ت, in dark green and gold.
- [Brand and design guide](branding/taleem-brand-guide.pdf) (9 pages) for people, with its [HTML source](branding/taleem-brand-guide.html).
- [DESIGN.md](branding/DESIGN.md): the same rules as exact values. `_bmad/config.toml` now points `design_system` to it, so the BMAD agents follow it.
- Logo files in `docs/branding/logos/`: SVG marks and app icon, PNG logos with the name.
- Draft screens for sign-up, entering the code, wrong code, expired link, email verified, and the email itself, on the [design canvas](https://claude.ai/artifact/FVWRPunMNbNfrxwHBny4p4) (private to the founder).

**Commands:** the guide is printed from its HTML with headless Chrome (`chrome --headless --no-pdf-header-footer --print-to-pdf=<file> <page.html>`).

**Checked:** every guide page and screen viewed as a picture; text contrast calculated for the main colour pairs (all 6.3:1 or higher, gold on white marked as not allowed).

**Still open:** a check for similar logos and trademarks, a vector version of the logo with the name, English screens, and expiry times for the code and link.

---

## 2026-12-23 — Step 9: Sign-up changed to email and password (PRD review)

**Why:** The founder reviewed the v1 features and changed how accounts work: email and password, not phone number and SMS code. See [ADR 0006](decisions/0006-email-password-sign-up.md).

**What changed**
- [PRD](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md) 1.6.0: E01, CAP-1, the v1 scope, the Account noun, the outside systems and OQ-5 now describe email and password sign-up. The user verifies the email after sign-up with a 6-digit code or a link. The email provider replaces the SMS provider.
- Password reset by email added to E01, because password login needs it.
- [Epics PDF](initiative-taleem-v1/prd-taleem-v1/taleem-v1-epics.pdf) rebuilt with the new sign-up text.
- [API conventions](architecture/api-conventions.md): sign-up method added to the authentication section.
- New ADR 0006.

**Commands:** the PDF was printed from an HTML page with headless Chrome (`chrome --headless --no-pdf-header-footer --print-to-pdf=<file> <page.html>`).

**Checked:** no phone or SMS sign-up text is left outside this log and ADR 0006; links in the changed files resolve; both PDF pages checked by eye.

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
