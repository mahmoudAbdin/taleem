---
title: "Taleem v1 — PRD"
template: prd
version: 1.8.0
status: final
created: "2026-12-21"
updated: "2026-12-23"
sources:
  - docs/project-brief.md
  - docs/architecture/api-conventions.md
  - docs/decisions/README.md
---

# Taleem v1 — PRD

## Table of Contents

- [Problem and users](#problem-and-users) — who it is for, why
- [OKRs](#okrs) — what v1 must prove to investors
- [Scope and non-goals](#scope-and-non-goals) — in, later, never
- [Invariants](#invariants) — rules no epic may break
- [Shared nouns and seams](#shared-nouns-and-seams) — data and outside systems
- [Journeys](#journeys) — teacher, student, payout, admin
- [Capabilities Matrix](#capabilities-matrix) — capabilities to epics and OKRs
- [Epic map](#epic-map) — the six epics and build order
- [Deferred decisions and risks](#deferred-decisions-and-risks) — open questions with owners

## Problem and users

**Readers:** the architect (Winston), the product owner (Sofia) and coding agents. Builds on the [product brief](../../project-brief.md), the [API conventions](../../architecture/api-conventions.md) and the [decision records](../../decisions/README.md). Taleem is a new product: nothing exists yet but the project scaffold.

**Problem.** Sudan has excellent teachers, but a student can only learn from the teachers within reach. Today teachers sell paid courses through contracts with individual schools, so a teacher's income is capped by one school, and students outside that school cannot join. No online course platform exists for Sudanese students. Internet in Sudan is unreliable and mobile data is expensive.

**What this is.** An online marketplace where Sudanese teachers publish recorded video and audio courses, set their own monthly and annual prices, and build a public profile. Students try free lessons, then subscribe. Taleem keeps 30% of each subscription. Payments go through local Sudanese payment providers.

**Who it serves in v1.**

| Who | Job |
|---|---|
| **Sudan Certificate students** (in Sudan and abroad) | Find the best teacher for each exam subject, try before paying, keep learning on a weak connection |
| **Teachers of Sudan Certificate subjects** | Reach students across the country and earn more than one school contract pays |

**Not served in v1:** other school levels, university students and teachers, schools as organisations.

## OKRs

**Judged by:** investors, at the end of the first Sudan Certificate exam season after launch. Read monthly before that.

**Objective 1 — Prove the marketplace works on both sides:** teachers publish, students pay, and teaching on Taleem pays off.

| ID | Key result | Today | Passable | Good | Excellent | How measured | Epics |
|---|---|---|---|---|---|---|---|
| **OKR-1 — Teachers publishing** | Approved teachers with at least one published course | 0 | 20 | 50 | 150 | Platform records | E01, E02, E03, E06 |
| **OKR-2 — Paying students** | Students with an active paid subscription | 0 | 500 | 2,000 | 10,000 | Platform payment records | E01, E02, E04, E05 |
| **OKR-3 — Teaching pays** | Share of active teachers whose monthly Taleem earnings beat their school contract | — | 30% | 50% | 80% | Payout records plus a teacher survey of contract income | E05 |

**Objective 2 — Students stay, on Sudan's internet.**

| ID | Key result | Today | Passable | Good | Excellent | How measured | Epics |
|---|---|---|---|---|---|---|---|
| **OKR-4 — Renewal** | Monthly subscriptions renewed for a second month | — | 40% | 60% | 75% | Payment records | E04, E05 |
| **OKR-5 — Lessons play** | Lesson plays that start without error | — | 95% | 98% | 99.5% | Player reports | E03, E04 |

**Counter-metrics**

- **Refunds and payment complaints** per 100 subscriptions: keeps OKR-2 honest (paying students who did not get what they paid for).
- **Teachers who stop publishing** within three months: keeps OKR-1 honest (teachers counted once, then gone).

## Scope and non-goals

**In v1** (web, Arabic and English, Sudan Certificate only)

- Email and password sign-up for students and teachers, with email verification; admins join by invitation; a basic student profile.
- Teacher profiles, approved by Taleem after an ID check and a sample lesson.
- Search by teacher, course and subject.
- Courses of recorded video and audio lessons, with free trial lessons.
- Plans chosen by each teacher: one course or all of their courses, monthly and annual prices.
- Payment through local Sudanese providers; 30% commission; monthly teacher payouts.
- Low-data playback for weak connections.
- Admin tools: the subjects list (E02); teacher approval and content removal (E06); payment problems and payouts (E05).

**Later**, and what brings each in

| Feature | Brought in when |
|---|---|
| Mobile app (iOS and Android) | Web v1 meets its Good bands |
| Offline lesson downloads | With the mobile app |
| Paid online exams with instant results | Teachers ask for it after v1 |
| Printed books delivered to students | A print and delivery partner is found |
| Offline practice assignments | After v1 |
| Teacher Premium (search visibility, profile viewers) | Enough teachers compete for the same subjects |
| Other school levels, then university | Sudan Certificate meets its Good bands |

**Never**

- Free videos paid for by advertising.
- Selling or sharing student data.
- Teachers taking students' payments outside Taleem.
- A live-class or video-call tool.

**Team and timing:** one developer (the founder) working with AI agents; no launch date. Six epics is a lot for one person, so each epic keeps its first version as small as its "done when" check allows.

## Invariants

- **INV-1 — Teachers get their 70%:** Taleem shall pay each teacher 70% of the full price of each subscription payment for the teacher's courses. Refunds: OQ-3.
- **INV-2 — Monthly payout:** Taleem shall pay each teacher the teacher's earned balance once every month.
- **INV-3 — Paid lessons stay paid:** IF a student has no active subscription that covers a paid lesson, THEN Taleem shall refuse the student access to that lesson.
- **INV-4 — Price holds for the paid period:** IF a teacher changes a price, THEN Taleem shall keep each student's current paid period at the price the student paid.
- **INV-5 — Arabic and English:** Taleem shall show every screen, email and message in Arabic and in English.
- **INV-6 — Expiring media links:** Taleem shall give access to lesson media only through links that expire.
- **INV-7 — Teacher approves and owns:** IF a teacher has not approved a course, THEN Taleem shall not publish that course.
- **INV-8 — One API for all apps:** Taleem shall provide every feature through the versioned API, so web and mobile apps follow the same rules ([API conventions](../../architecture/api-conventions.md)).
- **INV-9 — Students can stay anonymous:** IF a student opts out of profile-view sharing, THEN Taleem shall hide that student's identity from teachers. v1 stores the setting for Teacher Premium.
- **INV-10 — Unapproved teachers stay hidden:** IF a teacher profile is not approved, THEN Taleem shall not show that teacher's profile or courses to students.
- **INV-11 — Fees come from Taleem's share:** Taleem shall pay payment provider fees from Taleem's 30% share.
- **INV-12 — Teachers own their content:** Taleem shall treat each teacher as the owner of that teacher's course content.

## Shared nouns and seams

| Noun | What it is | Main states | Record held by |
|---|---|---|---|
| **Account** | A person who signs in with a verified email address and a password, with one role: student, teacher or admin | unverified, active, suspended | Taleem API |
| **Teacher profile** | A teacher's public page: bio, school, subjects, experience, photo | draft, pending approval, approved, rejected | Taleem API |
| **Subject** | A Sudan Certificate subject, used for search. Admins manage the list | — | Taleem API |
| **Course** | A teacher's structured set of lessons in one subject | draft, published, unpublished, removed | Taleem API |
| **Lesson** | One recorded video or audio item in a course, free trial or paid | uploading, processing, ready, failed | Taleem API (media in the media service) |
| **Plan** | What a teacher sells: one course or all of their courses, with a monthly and an annual price | active, retired | Taleem API |
| **Subscription** | A student's paid access under one plan for one period | pending payment, active, expired, cancelled, refunded | Taleem API |
| **Payment** | One charge through a local payment provider | pending, succeeded, failed, refunded | Provider, mirrored in Taleem API |
| **Teacher balance** | A teacher's earned 70% not yet paid out | — | Taleem API |
| **Payout** | A monthly transfer of a teacher's balance | scheduled, paid, failed | Taleem API and the provider |

```mermaid
erDiagram
  ACCOUNT ||--o| TEACHER_PROFILE : "has (teachers)"
  TEACHER_PROFILE ||--o{ COURSE : publishes
  COURSE ||--|{ LESSON : contains
  COURSE }o--|| SUBJECT : "is in"
  TEACHER_PROFILE ||--o{ PLAN : sells
  PLAN }o--o{ COURSE : covers
  ACCOUNT ||--o{ SUBSCRIPTION : "holds (students)"
  SUBSCRIPTION }o--|| PLAN : "is for"
  SUBSCRIPTION ||--o{ PAYMENT : "paid by"
  TEACHER_PROFILE ||--|| TEACHER_BALANCE : earns
  TEACHER_BALANCE ||--o{ PAYOUT : "paid out as"
```

**Seams** (systems outside Taleem)

| System | What crosses | Owner of the other side |
|---|---|---|
| Local payment provider(s) | Student payments in; teacher payouts out | Provider (to be chosen) |
| Media storage and streaming | Lesson, photo and ID document uploads in; expiring playback links out | Cloudflare R2 ([ADR 0008](../../decisions/0008-media-storage-and-streaming.md)) |
| Email provider | Verification codes and links, password resets, receipts, notices | Provider (to be chosen) |

## Journeys

- **UJ-1 — A teacher starts earning:** Amal, a physics teacher, signs up (E01), builds her profile (E02), is approved (E06), creates a course with free and paid lessons (E03), sets a plan and prices (E05), and publishes.
- **UJ-2 — A student subscribes:** Omar, a Sudan Certificate student, searches physics (E02), opens Amal's profile, plays a free lesson (E04), subscribes and pays through a local provider (E05), and studies the full course (E04).
- **UJ-3 — A teacher gets paid:** at month end, Taleem pays Amal 70% of her subscription income (E05).
- **UJ-4 — Taleem keeps quality:** a Taleem admin approves new teachers and removes content that breaks the rules (E06).

## Capabilities Matrix

| ID | Capability | Owning Epics | OKRs Moved |
|---|---|---|---|
| **CAP-1 — Email identity and roles** | Sign-up, login and roles by verified email and password | E01 | OKR-1, OKR-2 |
| **CAP-2 — Teacher profiles and approval** | Public teacher pages, checked by Taleem before going live | E02, E06 | OKR-1 |
| **CAP-3 — Discovery** | Finding teachers and courses by subject | E02 | OKR-2 |
| **CAP-4 — Course and media publishing** | Creating courses and uploading video and audio lessons | E03 | OKR-1, OKR-5 |
| **CAP-5 — Low-data learning** | Playing lessons on weak connections, my courses, progress | E04 | OKR-4, OKR-5 |
| **CAP-6 — Plans and subscriptions** | Teacher-defined plans and student access | E05 | OKR-2, OKR-4 |
| **CAP-7 — Payments and payouts** | Local provider payments in, monthly 70% payouts out, payment support | E05 | OKR-2, OKR-3 |
| **CAP-8 — Approval and moderation** | Teacher approval and content removal | E06 | OKR-1 |

## Epic map

**Build order:** the teacher side first, so teachers can build profiles, record and upload, and be approved before students arrive: **E01 → E02 → E03 → E06**, then **E05 → E04**. E02 delivers teacher profiles first and student search with it. **First epic: E01 Accounts.** The founder moved E04 before E06 and E05 (23 December 2026); paid lessons in E04 are finished with E05.

### E01: Accounts
- **Owns:** CAP-1. Students and teachers sign up with an email address and password, and verify the email after sign-up. Admins join by invitation only and use two-step login.
- **Done when:** a new user signs up with email and password, verifies the email with the 6-digit code or, on another account, with the link, logs in on another device and sees the role they chose; an invited admin logs in with two steps.
- **Moves:** OKR-1, OKR-2. **Needs:** nothing.
- **Saved for this epic:** sign-up by email and password. After sign-up the user verifies the email in either of two ways: a 6-digit one-time code (OTP) or a link. An account stays unverified until then, and cannot subscribe, upload lessons or ask for teacher approval. Limits and expiry times: [accounts and security design](../../architecture/accounts-and-security.md). A user who forgets the password resets it by email. A basic student profile. Students can opt out of profile-view sharing (INV-9).

### E02: Teacher profiles and search
- **Owns:** CAP-2 (with E06), CAP-3. A teacher builds a public profile; students search by teacher, course and subject.
- **Done when:** a student searches a subject and opens an approved teacher's profile with the teacher's courses.
- **Moves:** OKR-1, OKR-2. **Needs:** E01. Profiles show to students only after E06 approval (INV-10).

### E03: Course publishing
- **Owns:** CAP-4. A teacher creates a course, uploads video and audio lessons, and marks some lessons as free trial.
- **Done when:** a teacher uploads an audio and a video lesson and publishes the course.
- **Moves:** OKR-1, OKR-5. **Needs:** E01.

### E04: Learning
- **Owns:** CAP-5. A student plays lessons on a weak connection, with *My courses* and progress.
- **Done when:** a student on a slow connection plays a free lesson, then a paid lesson after subscribing, and resumes where they stopped.
- **Moves:** OKR-4, OKR-5. **Needs:** E03; E05 for paid lessons.

### E05: Subscriptions and payments
- **Owns:** CAP-6, CAP-7. Teachers set plans and prices; students pay through a local provider; access unlocks; Taleem keeps 30%; teachers are paid monthly; payment problems are handled.
- **Done when:** a student pays for a plan, the paid lessons unlock, and the teacher's balance grows by 70% of the price.
- **Moves:** OKR-2, OKR-3, OKR-4. **Needs:** E03.
- **Saved for this epic:** each teacher chooses whether a plan covers one course or all of their courses. 70% is of the full price. Payouts run monthly.

### E06: Teacher approval and moderation
- **Owns:** CAP-8, and shares CAP-2 with E02. Taleem staff approve teachers and remove content that breaks the rules.
- **Done when:** an admin approves a teacher after checking the ID and sample lesson, and the teacher's profile and courses become visible to students.
- **Moves:** OKR-1. **Needs:** E01, E02, E03.
- **Saved for this epic:** teacher approval checks an ID and a sample lesson.

## Deferred decisions and risks

| ID | Decision or question | Settled by | Needed by |
|---|---|---|---|
| **OQ-1 — Payment provider** | Which local provider(s) take payments and send payouts | User with Winston (architect) | Before E05 |
| **OQ-2 — Currency and prices** | Currency (SDG?), price ranges, handling inflation | User | Before E05 |
| **OQ-3 — Refunds** | When a student gets money back, and who pays for it; the answer must keep INV-1 true | User | Before E05 |
| **OQ-4 — Media service** | **Settled:** Cloudflare R2, links expire after 2 hours ([design](../../architecture/media-and-performance.md)). Still needed: legal advice on sanctions, Cloudflare's written confirmation, and a test from Sudan | User with Winston | Before E03 |
| **OQ-5 — Email provider** | **Partly settled** ([design](../../architecture/accounts-and-security.md)): code 15 minutes, link 24 hours; Resend recommended. Still needed: confirm the provider and domain, and test delivery to Sudan | User with Winston | Before E01 goes live |
| **OQ-6 — Schools** | Partners or competitors; can a school contract stop a teacher selling online | User | Before launch |
| **OQ-7 — National platform** | Whether the Ministry of Education or other partners are needed | User | After v1 |
| **OQ-8 — App store payments** | How mobile in-app purchase fees fit the 70% rule (INV-1) | User with Winston | Before the mobile app |
| **OQ-9 — Students under 18** | Whether a parent's consent is needed, and what data may be stored | User, with legal advice | Before launch |

**Risks**

| Risk | What is being done |
|---|---|
| Payment providers are unreliable or slow to pay out | Choose providers early (OQ-1); E05 handles failed payments and payouts |
| Too few teachers at launch (below 20) | Teacher side ships first (E01, E02, E03, E06) so teachers load courses before students arrive |
| Weak, expensive internet | Audio lessons and low-data playback (E04); offline downloads later |
| Paid lessons copied and shared | Expiring media links (INV-6); screen recording cannot be fully stopped |
| Instability in Sudan disrupts teachers, students or payments | Taleem is fully online, so displaced teachers and students can keep using it; payment continuity depends on the provider choice (OQ-1) |
