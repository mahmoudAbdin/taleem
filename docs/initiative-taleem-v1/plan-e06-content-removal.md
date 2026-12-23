---
title: 'E06 part 2: Content removal by admins'
type: feature
ticket: ''
created: '2026-12-23'
status: built
baseline_revision: 'ce79e7eb8ecd1ae6c7567c4499d7ca2e428538b5'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - docs/architecture/api-conventions.md
  - docs/initiative-taleem-v1/plan-e06-teacher-approval.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** CAP-8, INV-3, INV-5, INV-8, INV-10, INV-12, OKR-1

**Problem:** Admins have no way to take down a course or lesson that breaks the rules. The `removed` course state exists but only tests can set it; lessons have no removed state at all.

**Approach:** Admins with two-step login remove a whole course or a single lesson with a reason. Removed content is hidden from students at once but kept for the teacher (who owns it), who sees the reason and cannot republish or replace it. Each removal is recorded with the admin id and the teacher is emailed in their language.

**Success signal:** an admin removes a published course; it leaves search, its page and its player for students, the teacher sees the reason in the editor and gets the email, and `admin_audit` holds the row.

## Boundaries & Constraints

**Always:**
- INV-10 / INV-3: students never find, open or play removed content; `visible` stays the one course filter, and one shared lesson filter replaces the scattered `state = 'ready'` checks.
- INV-12: removal hides, never deletes; files, lessons and students' `lesson_progress` rows are kept.
- The teacher cannot undo a removal: no publish, edit, cover, reorder, re-upload or delete of removed content; a removed course stays removed.
- INV-5: emails and new screens in Arabic and English.
- INV-8: `/api/v1` routes with OpenAPI; admin routes need `@Authenticate({ mfa: true })` and `AdminPolicy`.
- The status change and its `admin_audit` row commit in one transaction (guarded update); the email is queued after commit and its failure is logged, as in teacher approval.
- Reason: 1–500 characters, required.
- Decided by the founder:
  - **Restore:** an admin can restore removed content. A restored course returns as `unpublished` (the teacher republishes it); a restored lesson returns to its course. The restore is recorded and the teacher is emailed.
  - **Entry point:** an admin viewing a public course page sees "Remove course" and a remove action per lesson, leading to an admin page for that course (`/admin/courses/:id`, any status, where restore also lives). The teacher review page links to that teacher's courses.
  - **Cache:** the website's course page cache (up to 5 minutes) is accepted; play, search, `/me/learning` and the API refuse at once.
  - **Email:** names the course or lesson, gives the reason and links to the editor.
  - **Renegotiated after review (2026-12-23):** a restored course that was never published returns as `draft` (the teacher can still delete it); one that was published returns as `unpublished`. Reordering is refused for a removed course but allowed in a live course that contains removed lessons (students never see them). A play link handed out before a removal keeps working until it expires (up to 2 hours, checked by the delivery Worker, which cannot see removals); nobody can open the lesson again, and docs and screens say so instead of "stops at once".

**Never:**
- Refunds or anything about subscribers (E05, OQ-3).
- Appeals, suspending teachers or accounts.
- Changing `delete` (draft only), the `publishedAt` rule, `isStaff`, or `lesson_progress`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| CAP-8 | Remove a course | Published course, reason | `removed`; gone from search, course page, `/me/learning`, play; audit row; email | No error expected |
| CAP-8 | Remove a lesson | Ready lesson in a published course, reason | Lesson gone from course page and player for students; rest of course unchanged; audit row; email | No error expected |
| CAP-8 | No reason | Empty reason | Nothing changes | 400 |
| CAP-8 | Twice | Already removed | Unchanged | 409 |
| INV-12 | Teacher tries to undo | Removed course: publish, edit, cover, reorder, new lesson, delete. Removed lesson: edit, re-upload, delete | Unchanged | 409 `course_removed` / `lesson_removed` |
| INV-12 | Teacher views | Removed course or lesson | Shown with the reason, read-only | No error expected |
| INV-3 | Student mid-course | Progress in a removed course | Course leaves `/me/learning`; `/me/learning/courses/:id` and saving refuse; progress rows kept | 404 |
| CAP-8 | Restore a course | Removed course | `unpublished` (or `draft` if never published), reason cleared; teacher can republish; audit row; email | Not removed → 409 |
| CAP-8 | Restore a lesson | Removed lesson | Back in its course for students if the course is visible; audit row; email | Not removed → 409 |
| CAP-8 | Not allowed | Teacher, or admin without two-step login | Refused | 401/403 / `mfa_required` |

</frozen-after-approval>

## Code Map

- `apps/api/src/database/schema.ts` -- `courses` (status has `removed`; add `removalReason`, `removedAt`, `removedBy`); `lessons` (add `removedAt`, `removalReason`, `removedBy`); `adminAudit`.
- `apps/api/src/courses/courses.repository.ts` -- `visible` (keep as the course filter), `counts`/`ready` SQL, `update(id, changes, whileStatus)`: add `alongside(tx)` like `TeachersRepository.update`.
- `apps/api/src/courses/courses.service.ts` -- existing removed guards (`update`, `publish` via `EDITABLE`, `unpublish`, `delete`, `setCover`); add to `startCover`; `get` filters `state==='ready'`.
- `apps/api/src/courses/lessons.service.ts` -- `playable` (inline rule), `owned()` throws `courseRemoved`; `reorder` lacks the guard; `delete`, `restartUpload`, `signParts`, `completeUpload` need a lesson-removed guard.
- `apps/api/src/learning/learning.service.ts` -- `mine`, `places`, `save` (via `playable`); `ofCourse` has no visibility check: add `visible` and the lesson filter.
- `apps/api/src/teachers/teachers.repository.ts` -- `readyLessons`, `sample` use `state='ready'`: use the shared lesson filter.
- `apps/api/src/common/api-error.ts` -- `course_removed` exists; add `lesson_removed`.
- Reuse from teacher approval: `admin-teachers.controller.ts` (guards, `@HttpCode(200)`, reason schema `line(500,1)`), `TeachersService.decide` (guarded update + audit in tx, email after commit with catch), `TeachersRepository.record`, `emails/email-content.ts` (`teacher-rejected` as model).
- `apps/web/src/app/[lang]/account/courses/[id]/editor.tsx` (removed notice at 37-52), `[id]/lessons.tsx` `LessonFile` (lesson notice), `my-courses.tsx`.
- `apps/web/src/app/[lang]/admin/admin.tsx`, `admin/teachers/*` -- admin page pattern. `apps/web/src/lib/public-api.ts` -- course pages cached up to 5 minutes.
- `apps/web/src/i18n/ar.ts`, `en.ts`, `lib/api.ts`.
- Tests: `test/courses.e2e-spec.ts` (240-252 set `removed` in the DB: switch to the admin route), `test/learning.e2e-spec.ts`, `test/support/people.ts` (`readyLesson`, `approve`, `joinAdmin`), `test/admin-teachers.e2e-spec.ts` (audit and email checks).

## Tasks & Acceptance

**Execution:**
- [x] `schema.ts` + migration -- removal columns on courses and lessons.
- [x] `courses/*` -- shared lesson filter used everywhere `state='ready'` decides what students see or count; guards on removed lessons; `startCover`/`reorder` guards; `alongside` on `CoursesRepository.update`.
- [x] `courses/admin-courses.controller.ts` (new) -- `GET /admin/courses/:id` (any status, with lessons), `POST /admin/courses/:id/remove`, `POST /admin/lessons/:id/remove`, `POST /admin/courses/:id/restore`, `POST /admin/lessons/:id/restore`, OpenAPI.
- [x] `learning/learning.service.ts` -- visibility in `ofCourse`.
- [x] `emails/email-content.ts` -- `course-removed`, `lesson-removed`, `course-restored`, `lesson-restored`, Arabic and English.
- [x] `MyCourse` / lesson responses -- removal reason and time for the teacher.
- [x] Web: teacher editor notices; admin course page `apps/web/src/app/[lang]/admin/courses/[id]/` with remove and restore; "Remove" actions on the public course page for admins (the public page stays cached, so the admin actions load on the client); link from the teacher review page to the teacher's courses; texts and types.
- [x] Tests: e2e for every matrix row; replace the DB shortcut in `courses.e2e-spec.ts`.
- [x] Docs: dev-log Step 30, ADR if a real choice is made, `deferred-work.md` entry marked done, guides if affected.

**Acceptance Criteria:**
- CAP-8: WHEN an admin removes a course or lesson, the system shall record the admin id, action, reason and time.
- INV-10: WHEN a course is removed, the system shall exclude it from every student route at once.
- INV-5: WHEN content is removed, the system shall email the teacher in their language with the reason.

## Implementation Notes

- The shared lesson filter is `studentLesson` in `src/courses/lesson-filter.ts`, its own file because `courses.repository.ts` and `teachers.repository.ts` import each other's filters. `playable` now selects `visible` and `studentLesson` in SQL instead of its inline rule; `isStaff` is unchanged, so the teacher and admins still play removed lessons.
- Admin removal and restore live in `RemovalsService` (`src/courses/removals.service.ts`); audit rows reuse `TeachersRepository.record`.
- Removal is allowed from any state but `removed`. A course removed while still a draft returns as a draft on restore (it was never published, so it stays deletable); every other course returns `unpublished`.
- Reorder is a course action: refused for a removed course (`course_removed`), allowed in a live course with removed lessons, which stay in the order. Unpublish and delete on a removed course now answer `409 course_removed` instead of silently doing nothing or `course_was_published`.
- The teacher's lesson updates (`change()`) and lesson delete also check `removed_at` in their guarded write, so they lose a race with an admin.
- `/me/learning/courses/:id` now answers 404 for a course students can't see (it had no check), for everybody.
- To let the teacher review page link "to that teacher's courses", `GET /admin/teachers/:id` gained `courses` (id, title, status; at most 100, the course limit), and the web teachers list can switch to approved and rejected pages, so removed courses can be found again for restore.
- A removed sample lesson no longer counts as the teacher's sample (`TeachersRepository.sample`).

## Plan Change Log

## Review Triage Log

**Pass 1 (quick lens):** high 0, medium 4, low 4, false 0, maybe-false 0. Three findings deviated from the frozen intent; the founder renegotiated it (see Boundaries), leaving doc and email fixes as patches. Routes: 8 patch.

| # | Finding | Verdict | Route | Evidence / action |
|---|---------|---------|-------|-------------------|
| 1 | Restore returns `draft`, frozen intent said `unpublished` | medium | patch (intent renegotiated) | `removals.service.ts restoreCourse()`. Founder chose draft-if-never-published; fix the `course-restored` email so a draft is not told to "publish again". |
| 2 | Removed lesson can be reordered, frozen matrix said 409 | low | patch (intent renegotiated) | `lessons.service.ts reorder()`. Founder chose to allow it in a live course; add an e2e assertion for both cases. |
| 3 | Already-issued play links keep working up to 2 h | medium | patch (intent renegotiated) | `media-token.ts LINK_SECONDS = 2*3600`, links checked by the delivery Worker. Founder accepted; correct "stops at once" in OpenAPI, `adminCourses.publicHint`, README and ADR 0017. |
| 4 | Teacher writes that race a course removal still land; lesson race gives untranslated 409 | medium | patch | `change()` checks only `lessons.removedAt`; `create()` checks status without a lock; conflict throws plain `ConflictException`. Guard course status in the write, lock the course row in `create`, answer `lesson_removed` when the lesson was removed. |
| 5 | Admin lesson-removal errors vanish | medium | patch | `admin/courses/[id]/course.tsx LessonLine` closes the form before the request, so its error is never shown. Close only after success. |
| 6 | Lessons of a removed course still count as a sample | medium | patch | `teachers.repository.ts sample()/readyLessons()` filter the lesson only. Also exclude lessons whose course is `removed`. |
| 7 | Switching admin teacher lists shows stale items and mixes "more" pages | low | patch | `teachers.tsx`: `useLoad` keeps the old result when the path changes; the "more" closure captures the old path. Remount the list per status (e.g. `key={list}`). |
| 8 | Unused text key `adminCourses.remove` | low | patch | Added to `ar.ts` and `en.ts`, never used. Delete it. |

## Design Notes

- One lesson predicate, e.g. `studentLesson = and(eq(lessons.state,'ready'), isNull(lessons.removedAt))`, replaces the separate `state='ready'` filters; the teacher's own views keep showing removed lessons, marked.
- A removed lesson stays in its course and counts toward nothing; deleting the course's other lessons follows the existing "a published course keeps one ready lesson" rule using the shared predicate.

## Verification

**Commands:**
- `docker compose -f docker-compose.dev.yml exec api npm run test:e2e` -- expected: all pass
- `docker compose -f docker-compose.dev.yml exec api npx vitest run --exclude src/media/media-token.spec.ts` -- expected: pass
- `docker compose -f docker-compose.dev.yml exec api npx oxlint src/ test/` and `npx tsc --noEmit` -- expected: clean
- `docker compose -f docker-compose.dev.yml exec web npx tsc --noEmit` and `npm run lint` -- expected: clean

**Manual checks (if no CLI):**
- Browser: admin removes a lesson, then a course; student loses them; teacher sees the reasons. Arabic on phone size, English on desktop.
