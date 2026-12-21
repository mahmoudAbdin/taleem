# Taleem (تعليم)

**Taleem** means *Learning*. It is an online courses platform: school and university teachers publish recorded **video** and **audio** courses and set their own monthly and annual subscription prices. Students search for teachers and courses, watch free trial lessons, and subscribe to unlock full courses. Think LinkedIn-style profiles plus Coursera-style courses.

A **mobile app** is planned, so the API is built for any client, not just the website.

## Repository layout

```
Taleem/
├── apps/
│   ├── api/                 NestJS backend (REST API, port 4000)
│   └── web/                 Next.js frontend (port 3000)
├── docs/                    All project documentation (start at docs/README.md)
├── .claude/skills/          BMAD Method agents (AI planning and development)
├── _bmad/                   BMAD project config (output folder: docs/)
├── docker-compose.yml       Production-like stack
├── docker-compose.dev.yml   Development stack with hot reload
└── package.json             npm workspaces root
```

## Quick start (Docker)

Requires Docker Desktop running.

Development, with hot reload (edit files on your machine, the apps reload):

```powershell
docker compose -f docker-compose.dev.yml up --build
```

Production-like build:

```powershell
docker compose up --build
```

Then open:

| What | URL |
|---|---|
| Website | http://localhost:3000 |
| API health check | http://localhost:4000/health |
| API docs (Swagger UI) | http://localhost:4000/api/docs |
| OpenAPI contract (JSON) | http://localhost:4000/api/docs-json |

Stop with `Ctrl+C`, then `docker compose down` (add `-f docker-compose.dev.yml` for the dev stack).

More detail: [docs/guides/docker.md](docs/guides/docker.md).

## Quick start (without Docker)

Requires Node.js 24.

```powershell
npm install
```

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

## Documentation

Everything is in [docs/](docs/README.md):

- [Project brief](docs/project-brief.md): what we are building
- [Development log](docs/dev-log.md): every step taken, in order
- [Decisions](docs/decisions/): why we chose what we chose
- [API conventions](docs/architecture/api-conventions.md): rules every endpoint follows (web and mobile)
- [Docker guide](docs/guides/docker.md)
- [BMAD guide](docs/guides/bmad.md): how we plan and build with AI agents

**Rule:** every change to this project is recorded in the development log. See [AGENTS.md](AGENTS.md).
