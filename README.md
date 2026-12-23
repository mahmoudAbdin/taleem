# Taleem (تعليم)

**Taleem** means *Learning*. It is an online courses platform: school and university teachers publish recorded **video** and **audio** courses and set their own monthly and annual subscription prices. Students search for teachers and courses, watch free trial lessons, and subscribe to unlock full courses. Think LinkedIn-style profiles plus Coursera-style courses.

A **mobile app** is planned, so the API is built for any client, not just the website.

## Repository layout

```
Taleem/
├── apps/
│   ├── api/                 NestJS backend (REST API, port 4000) and the media worker
│   ├── delivery/            Cloudflare Worker that hands out lessons in production
│   └── web/                 Next.js frontend (port 3000)
├── docs/                    All project documentation (start at docs/README.md)
├── .claude/skills/          BMAD Method agents (AI planning and development)
├── _bmad/                   BMAD project config (output folder: docs/)
├── docker-compose.yml       Production-like stack
├── docker-compose.dev.yml   Development stack with hot reload
└── package.json             npm workspaces root
```

## Quick start (Docker)

Requires Docker Desktop running. It also starts PostgreSQL, Redis, a test email inbox and the worker that converts lessons.

Development, with hot reload (edit files on your machine, the apps reload):

```powershell
docker compose -f docker-compose.dev.yml up --build
```

Production-like build (first copy `.env.example` to `.env` and fill in its secrets):

```powershell
docker compose up --build
```

Then open:

| What | URL |
|---|---|
| Website | http://localhost:3000 |
| Test email inbox (all emails arrive here) | http://localhost:8025 |
| API health check | http://localhost:4000/health |
| API docs (Swagger UI) | http://localhost:4000/api/docs |
| OpenAPI contract (JSON) | http://localhost:4000/api/docs-json |

Stop with `Ctrl+C`, then `docker compose down` (add `-f docker-compose.dev.yml` for the dev stack).

More detail: [docs/guides/docker.md](docs/guides/docker.md).

## Quick start (without Docker)

Requires Node.js 24. PostgreSQL, Redis and the test inbox still run in Docker.

```powershell
npm install
```

```powershell
Copy-Item apps/api/.env.example apps/api/.env
```

```powershell
docker compose -f docker-compose.dev.yml up -d postgres redis mailpit
```

```powershell
npm run db:migrate -w apps/api
```

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

## First admin

Admins are invited, never self-registered. This prints the invitation link for the first one, and works only while there is no admin:

```powershell
docker compose -f docker-compose.dev.yml exec api npm run admin:invite -- you@example.com en
```

Admins approve teachers on `/en/admin/teachers` (or `/ar/...`), after opening the teacher's ID document and playing their sample lesson. Every decision and every opening of an ID is recorded ([ADR 0016](docs/decisions/0016-teacher-approval.md)).

Admins remove a course or a lesson that breaks the rules from its course page ("Remove the course", "Remove the lesson"), which leads to `/en/admin/courses/<id>`. Students can no longer find or open it (a play link given out before the removal works until it expires, up to 2 hours); the teacher keeps it read-only with the reason and is emailed; an admin can restore it there. Every removal and restore is recorded ([ADR 0017](docs/decisions/0017-content-removal.md)).

## Documentation

Everything is in [docs/](docs/README.md):

- [Project brief](docs/project-brief.md): what we are building
- [Development log](docs/dev-log.md): every step taken, in order
- [Decisions](docs/decisions/): why we chose what we chose
- [API conventions](docs/architecture/api-conventions.md): rules every endpoint follows (web and mobile)
- [Docker guide](docs/guides/docker.md)
- [BMAD guide](docs/guides/bmad.md): how we plan and build with AI agents

**Rule:** every change to this project is recorded in the development log. See [AGENTS.md](AGENTS.md).
