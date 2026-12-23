---
title: 'E06 part 1: Teacher approval by admins'
type: feature
ticket: ''
created: '2026-12-23'
status: built
baseline_revision: '444016613c9c32f9b0bfa469bcd4992e51a393f8'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - docs/architecture/media-and-performance.md
  - docs/architecture/accounts-and-security.md
  - docs/architecture/api-conventions.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** CAP-2, CAP-8, INV-5, INV-7, INV-8, INV-10, INV-12, OKR-1

**Problem:** Teachers can send their page for review, but only a dev-only command (`npm run teacher:review`) can approve them, with no ID check, no sample lesson, no record of which admin decided, and no message to the teacher. No teacher can become visible in production.

**Approach:** Teachers upload an ID document to a private store and choose a sample lesson before sending their page. Admins with two-step login get an API and a page listing waiting teachers, open the ID through a short-lived recorded link, play the sample, and approve or reject with a reason. Every decision is recorded and the teacher is emailed. The dev command is retired.

**Success signal:** an admin approves a teacher after viewing the ID and playing the sample, and the teacher's profile and courses appear in student search.

## Boundaries & Constraints

**Always:**
- INV-10: only `approved`, non-suspended teachers are visible; the existing `visible` filters stay unchanged.
- INV-7 / INV-12: approval never publishes or changes a teacher's course.
- INV-5: every new screen and email in Arabic and English.
- INV-8: every action goes through `/api/v1`, documented in OpenAPI.
- ID documents (media design §6): private `identity` store, never public or on the CDN; upload by 10-minute signed link; JPG, PNG, HEIC or PDF up to 10 MB, type checked from the file's bytes; the teacher can replace but not download it; admins view it by a 5-minute link and every view is recorded with the admin id; never in emails, logs or test data (tests use generated files).
- Admin routes need role admin and two-step login; each decision and each ID view writes an `admin_audit` row in the same transaction.
- A decision is applied only while the profile is `pending` (guarded update); a second decision gets 409.
- Decided by the founder: the sample is one of the teacher's own ready lessons, chosen before sending (no separate upload); the rejection email includes the admin's reason and a link to the teacher's page; ID files are deleted 30 days after the decision, and 90 days after upload when the page was never sent (proposed rule, to be confirmed by legal advice).

**Never:**
- Content removal of courses and lessons (deferred, see `deferred-work.md`).
- Suspending accounts, admin recovery, Teacher Premium.
- Changing the `teacher_status` enum values or the public behaviour of the `originals`, `images` and `lessons` stores.
- Giving the media worker access to the identity store.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| CAP-2 | Submit complete page | Draft profile with ID and sample | Status `pending` | No error expected |
| CAP-2 | Submit without ID or sample | Draft profile | 400 `profile_incomplete`, `missing` lists `idDocument` / `sampleLesson` | Nothing changes |
| CAP-8 | Bad ID file | 12 MB file, or a ZIP named `.jpg` | Refused | 400 with a reason the page shows |
| CAP-8 | Sample not the teacher's own, or not ready | Lesson id of another teacher | Refused | 400 |
| CAP-8 | Admin lists waiting teachers | Two pending, one draft | Two returned, oldest first | No error expected |
| CAP-8 | Admin opens ID | Pending teacher | 5-minute link; audit row `teacher.id-viewed` | No error expected |
| INV-10 | Approve | Pending teacher | `approved`; profile and published courses appear in search; audit row; email | No error expected |
| CAP-8 | Reject | Pending teacher, reason | `rejected`; reason on teacher's page; audit row; email | Empty reason → 400 |
| CAP-8 | Decision twice | Already approved | Unchanged | 409 |
| CAP-8 | Not allowed | Teacher, or admin without two-step login | Refused | 403 / `mfa_required` |
| CAP-8 | Expired ID link | Link older than 5 minutes | Refused | 403 |

</frozen-after-approval>

## Code Map

- `apps/api/src/database/schema.ts` -- `teacherProfiles` (status, submittedAt, reviewedAt, rejectionReason). Add ID document key/type/uploaded-at, `sampleLessonId`, `reviewedBy`. `adminAudit` for records.
- `apps/api/src/teachers/teachers.service.ts` -- `submit` (with `missing()`) and `review(userId, decision)`. Extend `missing()` and `review` (admin, audit, email). Keep `review`'s call shape usable by `test/support/people.ts`.
- `apps/api/src/teachers/teachers.repository.ts` -- guarded `update(..., {whileStatus})`; `visible` (INV-10): do not change.
- `apps/api/src/teachers/my-teacher-profile.controller.ts` -- add ID upload start/finish and sample choice here.
- `apps/api/src/teachers/review-teacher.ts` + `teacher:review` in `apps/api/package.json` -- remove.
- `apps/api/src/subjects/admin-subjects.controller.ts`, `SubjectsService.record` -- pattern for admin controller, `@Authenticate({mfa:true})`, `@Can(AdminPolicy,'manage')`, audit in transaction.
- `apps/api/src/files/storage.ts`, `config/env.ts` -- add `IDENTITY` area (`R2_BUCKET_IDENTITY`), not in worker storage or `workerEnvSchema`.
- `apps/api/src/files/photos.service.ts`, `files/files.controller.ts` -- signed upload pattern and local signed PUT; `detectContentType` for type checks.
- `apps/api/src/maintenance/maintenance.module.ts` -- daily jobs; add ID deletion.
- `apps/api/src/emails/email-content.ts`, `emails.service.ts` -- add `teacher-approved`, `teacher-rejected`.
- `apps/api/src/courses/course-access.ts`, `POST /lessons/:id/play` -- admins already play any lesson; reuse for the sample.
- `apps/web/src/app/[lang]/admin/admin.tsx` -- add "Teachers waiting" link. Copy `admin/subjects/` structure for `admin/teachers/`.
- `apps/web/src/app/[lang]/account/teacher-page/editor.tsx` -- `Approval` section: add ID upload and sample picker.
- `apps/web/src/lib/api.ts`, `i18n/ar.ts`, `i18n/en.ts` -- client, types, texts (`adminTeachers`).
- `apps/api/test/support/people.ts` (`approve`), `test/teachers.e2e-spec.ts` -- update helper; add admin review tests.

## Tasks & Acceptance

**Execution:**
- [x] `apps/api/src/database/schema.ts` + migration -- add ID and sample columns and `reviewedBy` -- data for the review.
- [x] `apps/api/src/files/storage.ts`, `config/env.ts`, Docker env files -- `identity` store, local and R2 -- private ID files.
- [x] `apps/api/src/teachers/*` -- ID upload (start, finish with byte check), sample choice, `missing()` needs both; `review` takes the admin, writes audit, sends email -- teacher side.
- [x] `apps/api/src/teachers/admin-teachers.controller.ts` (new) -- `GET /admin/teachers?status=pending`, `GET /admin/teachers/:id`, `POST /admin/teachers/:id/id-document-link`, `POST /admin/teachers/:id/approve`, `POST /admin/teachers/:id/reject` with OpenAPI -- admin side.
- [x] `apps/api/src/maintenance/*` -- daily deletion of ID files by the retention rule.
- [x] `apps/api/src/emails/email-content.ts` -- two emails, Arabic and English.
- [x] Remove `review-teacher.ts` and the `teacher:review` script.
- [x] `apps/web/.../account/teacher-page/editor.tsx` -- ID upload and sample picker in the Approval section.
- [x] `apps/web/.../admin/teachers/` (new) + link in `admin.tsx` -- list, detail with ID view and sample player, approve and reject.
- [x] `apps/web/src/i18n/ar.ts`, `en.ts`, `lib/api.ts` -- texts and types.
- [x] `apps/api/test/*` -- update `approve()`; e2e for every matrix row.
- [x] Docs: dev-log Step 29, ADR for any real choice, `docker.md` (remove `teacher:review`, add identity store), `api-conventions.md` if needed, `media-and-performance.md` §9, README.

**Acceptance Criteria:**
- OKR-1: WHEN an admin approves a teacher, the system shall show that teacher's profile and published courses in student search.
- CAP-8: WHEN any admin views an ID or decides, the system shall record the admin id, action and time.
- CAP-8: The system shall serve ID files only to admins with two-step login, through a link that ends after 5 minutes.
- INV-5: WHEN a teacher is approved or rejected, the system shall email them in their language.

## Implementation Notes

- Added `GET /me/teacher-profile/sample-lessons` (paged) so the sample picker gets the teacher's ready lessons in one request; the code map named only start/finish and the choice.
- Teacher-side refusals carry error codes (`invalid_id_document`, `id_document_too_large`, `invalid_sample_lesson`); a second decision is `409 not_pending`.
- For a non-admin, the admin routes answer 401 or 403 (the authentication package may ask for the second step first), as the existing admin routes do. An admin without the second step gets `mfa_required`.
- `approve()` in `test/support/people.ts` now goes through the admin API; `joinAdmin()` returns the same admin for one test app.

## Plan Change Log

## Review Triage Log

**Pass 1 (quick lens):** high 0, medium 5, low 2, false 0, maybe-false 0. Routes: 6 patch, 1 defer (part of the email finding), 1 reject.

| # | Finding | Verdict | Route | Evidence / action |
|---|---------|---------|-------|-------------------|
| 1 | Admins can open the ID of a `draft` page | medium | patch | `idDocumentLink()` checks only `idDocumentKey`; the purpose is checking a sent page. Refuse drafts; the web review page hides the button for drafts. |
| 2 | Bad `cursor` gives 500 | medium | patch | `reviews()` passes the unchecked id part to a uuid column; `readyLessons()` regex accepts 36 dashes. Validate as uuid, ignore otherwise. |
| 3 | ID files can be kept forever with no row naming them | medium | patch | Old-file delete failure is only logged, and two concurrent `PUT id-document` both save over the same old key. Make the save conditional on the old key, and sweep unnamed files under `documents/` in the daily job. |
| 4 | One failure stops the nightly deletion | medium | patch | The loop has no per-row catch and no order; one stuck row blocks the rest and `deleteAbandoned()`. Catch, log and continue per row; order the rows. |
| 5 | Deletion job can strip a resent (`pending`) page | low | patch | `forgetDocument()` is guarded by key only and runs after the file delete. Clear the row first, guarded on status not `pending`; delete the file only when the row was cleared. |
| 6 | Email failure after commit: admin gets 500, teacher never emailed | medium | patch + defer | Real: `emails.send()` runs after commit and a retry gets 409. Patch: catch and log so the decision returns. Defer: a durable outbox so the email is never lost. |
| 7 | HEIF accepted at upload, refused by byte check | low | reject | `detectContentType` maps brands heic/heix/heim/heis to `image/heic` (checked in `@nestjs/storage` dist); only generic `mif1` HEIF is refused, which iPhones do not produce. Unlikely in use, and narrowing the announced types could refuse real iPhone photos labelled `image/heif`. |
| 8 | Sample picker shows one lesson while holding another | low | patch | `editor.tsx:279,302,309`: `picked` starts as the current sample even when it is not among the ready choices, so the select shows the first option and the button stays disabled. Fall back to the first choice when the current sample is not listed. |

## Design Notes

- The sample lesson is chosen from the teacher's own lessons; it reuses conversion and the player instead of a second upload pipeline.
- ID files are stored as uploaded (sharp cannot read HEIC); the type comes from the bytes, not the name.
- ID view link: a signed URL on R2; locally a token-checked API route like `media/:token`, never `FilesController`.

## Verification

**Commands:**
- `docker compose -f docker-compose.dev.yml exec api npm test` -- expected: pass
- `docker compose -f docker-compose.dev.yml exec api npm run test:e2e` -- expected: all pass, new admin-teacher tests included
- `docker compose -f docker-compose.dev.yml exec api npx oxlint src/ test/` -- expected: clean
- `npx tsc --noEmit -p apps/web` -- expected: clean

**Manual checks (if no CLI):**
- Browser: teacher uploads a generated ID image and picks a sample, sends; admin opens the ID, plays the sample, approves; the teacher appears in search. Arabic on phone size, English on desktop.
