# Docker guide

Requires **Docker Desktop** running. All commands run from the repository root.

## The two stacks

| File | Use | How the code gets in | Reload on edit |
|---|---|---|---|
| `docker-compose.dev.yml` | Day-to-day development | Your `apps/api` and `apps/web` folders are mounted into the containers | Yes |
| `docker-compose.yml` | Production-like test, and the base for deployment | Compiled into the image at build time | No, rebuild |

Both run the API on **http://localhost:4000**, the website on **http://localhost:3000** and the test email inbox on **http://localhost:8025**, so run only one stack at a time.

## Services

| Service | What it is for | Port on your computer (dev) |
|---|---|---|
| `postgres` | PostgreSQL 18, all data ([ADR 0009](../decisions/0009-postgresql-database.md)) | 5433 (user, password and database: `taleem`) |
| `redis` | Queues (emails, daily clean-up) and attempt limits | 6380 |
| `mailpit` | Catches every email. Nothing reaches real people | 8025 (inbox), 1025 (SMTP) |
| `worker` | Converts uploaded lessons with FFmpeg, one at a time ([ADR 0014](../decisions/0014-lesson-conversion.md)) | |
| `migrate` | Production-like stack only: updates the database, then exits | |

Ports 5433 and 6380 avoid a PostgreSQL or Redis already installed on the computer.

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

`node_modules` lives in Docker volumes, not your folder. After `npm install <pkg> -w apps/api` (or `apps/web`), delete those two volumes and rebuild:

```powershell
docker compose -f docker-compose.dev.yml down
```

```powershell
docker volume rm taleem-dev_api_node_modules taleem-dev_web_node_modules
```

```powershell
docker compose -f docker-compose.dev.yml up -d --build
```

**Don't use `down -v`** unless you want an empty database: it deletes that volume too.

### Changing the database

Edit `apps/api/src/database/schema.ts`, then make a migration and read its SQL before using it:

```powershell
npm run db:generate -w apps/api -- --name what-changed
```

The dev API applies new migrations when it starts. Without Docker: `npm run db:migrate -w apps/api`. Never edit a migration that others already ran.

### Uploaded files

The dev stack keeps them in `apps/api/storage/` on your computer (ignored by git). Teachers' ID documents are in `storage/identity/`, opened only through signed links. Delete the folder to start again; photos and lessons then disappear from the pages.

Lessons are converted by the `worker` service. If a lesson stays on "preparing", look at its log:

```powershell
docker compose -f docker-compose.dev.yml logs -f worker
```

### Approving a teacher

Teachers upload an ID document and choose a sample lesson on their page, then send it. An admin approves or rejects it on the admin page (`/en/admin/teachers`), after opening the ID and playing the sample. Admins need two-step login. Use only generated pictures as ID documents in development, never real ones.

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

The end-to-end tests make their own temporary databases and don't touch your data.

The conversion test needs FFmpeg, so it runs in the worker's container and is skipped elsewhere. The offset keeps it apart from tests running at the same time:

```powershell
docker compose -f docker-compose.dev.yml exec -e TEST_REDIS_OFFSET=12 worker npm run test:e2e -- conversion
```

Uploads in parts, as in production, are tested against a local stand-in for R2:

```powershell
docker run --rm -d --name taleem-s3 -p 127.0.0.1:5555:5000 motoserver/moto
```

```powershell
$env:S3_TEST_ENDPOINT="http://127.0.0.1:5555"; npm run test:e2e -w apps/api -- upload-in-parts
```

```powershell
docker stop taleem-s3
```

## Production-like stack

Copy `.env.example` to `.env` once and fill in its secrets and its Cloudflare R2 test buckets (needed since E02: production never keeps files in a container). Changing them later signs out nobody, but a new `TOTP_ENCRYPTION_KEY` makes admins' authenticator apps stop working, and PostgreSQL keeps its first password.

```powershell
docker compose up --build
```

- The media worker uses its own R2 key (`R2_WORKER_…`), limited to the originals and lessons buckets. It never gets the identity bucket.
- The identity bucket (`R2_BUCKET_IDENTITY`) holds teachers' ID documents: private, no public address, CORS for `PUT` from the website, and a rule that deletes `incoming/` after one day ([ADR 0016](../decisions/0016-teacher-approval.md)).
- Lessons play through the [delivery Worker](../../apps/delivery/README.md) on Cloudflare. Until it is deployed, lessons upload and convert here but don't play.
- The web container starts only after the API's health check (`/health`) passes.
- `migrate` runs before the API starts.
- Invite the first admin: `docker compose exec api node dist/admin/invite-first-admin.js you@example.com en`.
- Containers run as the non-root `node` user.
- The web image uses Next.js standalone output (only the files the server needs).

## Images

| Image | Dockerfile | Targets |
|---|---|---|
| `taleem-api` | `apps/api/Dockerfile` | `dev`, `runtime` |
| `taleem-worker` | `apps/api/Dockerfile` | `worker-dev`, `worker` |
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
| `WEB_URL` | api | none | Address of the website, used in email links |
| `DATABASE_URL`, `REDIS_URL` | api | none | Connections |
| `SMTP_URL`, `MAIL_FROM` | api | Mailpit in Docker | Email service and sender. Encryption is required, except to Mailpit |
| `AUTH_SECRET`, `TOTP_ENCRYPTION_KEY` | api | none | Secrets, 32 characters or more |
| `TRUST_PROXY` | api | 0 | How many proxies stand in front of the API. **Must be right in production**, or attempt limits see every visitor as one address |
| `API_URL` | api | `http://localhost:4000` | Where browsers find the API; used in links to local files |
| `STORAGE_DRIVER` | api | `local` | Where uploaded files go: `local` (development only) or `r2` |
| `STORAGE_LOCAL_ROOT`, `STORAGE_SIGNING_KEY` | api, `local` | `storage`, none | Folder for the files, and the secret for upload links |
| `R2_*`, `IMAGES_BASE_URL` | api, `r2` | none | Cloudflare R2, see [storage settings](../architecture/media-and-performance.md#development-and-production-storage) |
| `API_INTERNAL_URL` | web | `NEXT_PUBLIC_API_URL` | Where the web server itself finds the API; `http://api:4000` in Docker |
| `NEXT_PUBLIC_API_URL` | web, **at build time** | `http://localhost:4000` | Where the browser finds the API |
| `PORT` | web | 3000 | Port the website listens on |
| `TSC_WATCHFILE`, `TSC_WATCHDIRECTORY` | api (dev only) | polling | Make file watching work through Windows mounts |
| `WATCH_POLL_INTERVAL_MS` | web (dev only) | 1000 | Same, for Next.js; see `apps/web/next.config.ts` |

The API stops at startup and names any missing setting. Secrets go in a `.env` file that is never committed: `.env` for Docker, `apps/api/.env` for running without it. The dev stack has fixed, public development secrets.

## Troubleshooting

- **`failed to connect to the docker API ... dockerDesktopLinuxEngine`**: Docker Desktop isn't running. Start it and wait until it says *Engine running*.
- **Port already in use**: the other stack, or `npm run dev:*`, is still running. Stop it.
- **Edits don't reload**: check the polling variables above are set in `docker-compose.dev.yml`.
- **A new page answers 404 in the dev website**: a new folder was not noticed. Run `docker compose -f docker-compose.dev.yml restart web`.
- **`Cannot find module` after adding a package**: recreate the volumes (see above).
