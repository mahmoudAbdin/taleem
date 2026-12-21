# 0001. Plan and build with the BMAD Method

- **Date:** 2026-12-21
- **Status:** Accepted

## Context
Taleem is built with AI coding agents. Without a method, requirements, architecture and code drift apart.

## Decision
Use the BMAD Method (v7.2.1, Method module) in Claude Code: analyst → PM → UX → architect → product owner → developer, with documents saved in `docs/`.

## Consequences
- Each feature starts from a written story with acceptance criteria.
- BMAD skills live in `.claude/skills/`; update with `npx bmad-method update`.
