# Docker guide

Requires **Docker Desktop** running. All commands run from the repository root.

## The two stacks

| File | Use | How the code gets in | Reload on edit |
|---|---|---|---|
| `docker-compose.dev.yml` | Day-to-day development | Your `apps/api` and `apps/web` folders are mounted into the containers | Yes |
| `docker-compose.yml` | Production-like test, and the base for deployment | Compiled into the image at build time | No, rebuild |

Both run the API on **http://localhost:4000** and the website on **http://localhost:3000**, so run only one stack at a time.

## Development stack

Start (first time, or after changing dependencies):

```powershell
docker compose -f docker-compose.dev.yml up --build
```

Start in the background:

```powershell
docker compose -f docker-compose.dev.yml up -d
```

Follow the logs:

```powershell
docker compose -f docker-compose.dev.yml logs -f
```

Stop:

```powershell
docker compose -f docker-compose.dev.yml down
```

### After adding or removing an npm package

`node_modules` lives in Docker volumes, not your folder. After `npm install <pkg> -w apps/api` (or `apps/web`), rebuild and recreate the volumes:

```powershell
docker compose -f docker-compose.dev.yml down -v
```

```powershell
docker compose -f docker-compose.dev.yml up -d --build
```

### Running tools inside the containers

```powershell
docker compose -f docker-compose.dev.yml exec api npm test
```

```powershell
docker compose -f docker-compose.dev.yml exec api npm run test:e2e
```

```powershell
docker compose -f docker-compose.dev.yml exec api npx oxlint src/ test/
```

Note: on this Windows machine an Application Control policy blocks oxlint's native binary, so lint runs in the container. The `--type-aware` rules in `npm run lint` need a glibc-based image and don't run on the Alpine image yet.

## Production-like stack

```powershell
docker compose up --build
```

- The web container starts only after the API's health check (`/health`) passes.
- Containers run as the non-root `node` user.
- The web image uses Next.js standalone output (only the files the server needs).

## Images

| Image | Dockerfile | Targets |
|---|---|---|
| `taleem-api` | `apps/api/Dockerfile` | `dev`, `runtime` |
| `taleem-web` | `apps/web/Dockerfile` | `dev`, `runtime` |

Both are built with the repository root as context because the root `package-lock.json` holds every dependency (npm workspaces). Build one by hand:

```powershell
docker build -f apps/api/Dockerfile -t taleem-api .
```

## Environment variables

| Variable | Service | Default | Meaning |
|---|---|---|---|
| `PORT` | api | 4000 | Port the API listens on |
| `CORS_ORIGINS` | api | `http://localhost:3000` | Browser origins allowed to call the API, comma-separated |
| `PORT` | web | 3000 | Port the website listens on |
| `TSC_WATCHFILE`, `TSC_WATCHDIRECTORY` | api (dev only) | polling | Make file watching work through Windows mounts |
| `WATCH_POLL_INTERVAL_MS` | web (dev only) | 1000 | Same, for Next.js; see `apps/web/next.config.ts` |

Secrets will go in a `.env` file that is never committed (see `apps/api/.env.example`).

## Troubleshooting

- **`failed to connect to the docker API ... dockerDesktopLinuxEngine`**: Docker Desktop isn't running. Start it and wait until it says *Engine running*.
- **Port already in use**: the other stack, or `npm run dev:*`, is still running. Stop it.
- **Edits don't reload**: check the polling variables above are set in `docker-compose.dev.yml`.
- **`Cannot find module` after adding a package**: recreate the volumes (see above).
