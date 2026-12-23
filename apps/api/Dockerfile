# Taleem API (NestJS) — build from the repo root:
#   docker build -f apps/api/Dockerfile -t taleem-api .

# ---- deps: install all workspace dependencies from the root lockfile ----
FROM node:24-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace apps/api --include-workspace-root=false

# ---- dev: used by docker-compose.dev.yml (source is bind-mounted) ----
FROM deps AS dev
WORKDIR /repo/apps/api
ENV NODE_ENV=development
EXPOSE 4000
CMD ["npm", "run", "start:dev"]

# ---- worker-dev: the media worker for docker-compose.dev.yml ----
FROM dev AS worker-dev
RUN apk add --no-cache ffmpeg
CMD ["npm", "run", "start:worker:dev"]

# ---- build: compile TypeScript to dist/ ----
FROM deps AS build
COPY apps/api apps/api
RUN npm run build --workspace apps/api

# ---- prod-deps: runtime dependencies only ----
FROM node:24-alpine AS prod-deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace apps/api --include-workspace-root=false --omit=dev

# ---- app: compiled code with its runtime dependencies ----
FROM node:24-alpine AS app
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /repo/node_modules ./node_modules
COPY --from=build /repo/apps/api/package.json ./package.json
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/apps/api/drizzle ./drizzle

# ---- worker: converts lessons with FFmpeg ----
#   docker build -f apps/api/Dockerfile --target worker -t taleem-worker .
FROM app AS worker
RUN apk add --no-cache ffmpeg
USER node
CMD ["node", "dist/worker.js"]

# ---- runtime: the API. Small image, non-root user ----
FROM app AS runtime
USER node
EXPOSE 4000
ENV PORT=4000
CMD ["node", "dist/main.js"]
