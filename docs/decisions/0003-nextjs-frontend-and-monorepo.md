# 0003. Next.js frontend, npm workspaces monorepo

- **Date:** 2026-12-21
- **Status:** Accepted

## Context
Teacher and course pages must be found by search engines; the app also needs rich logged-in screens.

## Decision
- Next.js 16 (App Router, TypeScript, Tailwind CSS 4) in `apps/web`.
- One git repository with npm workspaces (`apps/*`) and a single root `package-lock.json`. The future mobile app will be `apps/mobile`.

## Alternatives
Separate repositories (harder to change API and clients together); pnpm/Turborepo (can be added later if builds get slow).

## Consequences
Install dependencies from the root (`npm install`, `npm install <pkg> -w apps/web`).
