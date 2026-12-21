# Taleem — Project Brief

> **Taleem** (تعليم) means *Learning*. Status: initial idea, to be refined with BMAD (analyst → PM → architect).

## Vision

An online courses platform where **school and university teachers** publish their own courses and sell access through subscriptions. It mixes **LinkedIn** (professional profiles, discovering people) with **Coursera** (structured online courses).

## Platforms

- **Web** first (`apps/web`).
- **Mobile app** (iOS and Android) later. The API is built for both from day one: see [API conventions](architecture/api-conventions.md).

## Users

| Role | What they do |
|---|---|
| **Teacher** | Signs up, builds a public profile, creates and uploads courses, marks some content as free trial, and sets their own subscription prices. |
| **Student** | Signs up, has a profile, searches teachers and courses, views teacher profiles and trial content, and subscribes to unlock full courses. |

## Core features (first version)

1. **Accounts and auth** for two roles: teacher and student.
2. **Profiles**
   - Teacher: bio, school/university, subjects, experience, photo, list of courses.
   - Student: basic profile (details to be decided).
3. **Courses**
   - A course has lessons. Each lesson is a **recorded video** or **recorded audio (voice)**.
   - Teachers upload media; the platform stores and streams it.
   - Some lessons/courses are marked **trial** (free preview).
4. **Subscription plans set by the teacher**
   - Monthly price and annual price.
   - A subscription unlocks the teacher's full courses (scope to confirm: per teacher or per course).
5. **Search and discovery**: search by teacher name, course title, subject.
6. **Access control**: trial content is public; full content requires an active subscription.

## Open questions

- Does one subscription unlock **all** of a teacher's courses, or one course?
- Payment provider (e.g. Stripe, or a regional gateway) and currency; platform commission?
- Languages: Arabic and English (RTL support)?
- Video/audio hosting: own storage (S3-compatible + streaming) or a managed service (Mux, Cloudflare Stream, Bunny)?
- Teacher verification (prove they are a real teacher)?
- Social features later: following teachers, reviews/ratings, comments, certificates?
- Mobile: native (Swift/Kotlin) or cross-platform (React Native/Expo, Flutter)? Offline downloads of lessons?
- Mobile payments: app store in-app purchases, or subscribe on the web only?

## Tech stack

| Layer | Choice |
|---|---|
| Method | BMAD Method (`.claude/skills/`, say `bmad` in Claude Code) |
| Backend | NestJS — `apps/api` |
| Frontend | Next.js (App Router, TypeScript, Tailwind) — `apps/web` |
| Mobile (future) | To decide, as `apps/mobile` |
| Repo | npm workspaces monorepo |
| Runtime | Docker (`docker-compose.yml`, `docker-compose.dev.yml`) |
| To decide | Database (likely PostgreSQL + Prisma/TypeORM), media storage, payments, auth approach |
