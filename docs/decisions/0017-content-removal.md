# 0017. Content removal: hide, never delete, and let admins restore

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
Admins need to take down a course or a single lesson that breaks the rules (CAP-8, E06 part 2). Students must stop finding and opening it (INV-3, INV-10), but the content is the teacher's and nothing may be deleted (INV-12). The `removed` course state existed, but only tests could set it, and lessons had no such state. Plan: [plan-e06-content-removal.md](../initiative-taleem-v1/plan-e06-content-removal.md).

## Decision
- **Removal hides.** A course gets `status = 'removed'`; a lesson keeps its conversion `state` and gets `removed_at`. Both keep the reason, the time and the admin (`removal_reason`, `removed_at`, `removed_by`). Files, lessons and students' places stay.
- **One lesson filter for students.** `studentLesson` (ready and not removed, in `courses/lesson-filter.ts`) replaces every `state = 'ready'` check that decides what students see, play or count: the course page, cards, the player, `/me/learning`, saving progress, the sample-lesson choice and the "a published course keeps one ready lesson" rule. `visible` stays the one course filter, and `/me/learning/courses/:id` now uses it too.
- **The teacher cannot undo it.** A removed course refuses every change (`409 course_removed`): edit, publish, unpublish, cover, reorder, new lessons, delete. A removed lesson refuses rename, re-upload and delete (`409 lesson_removed`). The guarded updates also check the removal, so a teacher's change that races an admin loses. The teacher still sees both, read-only, with the reason, and can still play them; so can admins.
- **Admins can restore** (founder's choice; the draft case renegotiated after review). A restored course that was published returns `unpublished` and the teacher decides when to publish it again; a course removed while still a draft returns as a draft, so it stays deletable. The restore email words each case. A restored lesson is back in its course at once.
- **Each change commits with its `admin_audit` row** (`course.removed`, `course.restored`, `lesson.removed`, `lesson.restored`). A second removal gets `409 course_removed` / `lesson_removed`; restoring what is not removed gets `409 not_removed`.
- **The teacher is emailed** after the commit, in their language, naming the course or lesson, with the reason and a link to the editor (founder's choice). A queue failure is logged; the change stands.
- **Entry points:** an admin viewing a public course page gets "Remove the course" and "Remove the lesson" links, loaded in the browser because the page is cached for everybody. They lead to `/admin/courses/:id` (any state; restore lives there too). The teacher review page lists the teacher's courses, and the waiting-teachers list can also show approved and rejected pages, so removed courses can be found again.
- **The website's course page cache (up to 5 minutes) is accepted** (founder's choice); new play links, search, `/me/learning` and the API refuse at once.
- **Play links already given out keep working until they expire** (up to 2 hours; founder's choice after review). They are checked by the delivery Worker, which cannot see removals. Nobody can get a new link, so nobody can open the lesson again.

## Alternatives
- **A `removed` value in `lesson_state`:** conversion moves the state on (a lesson removed while converting would become `ready` again), and restoring would have to remember the old state. A separate column keeps the two apart.
- **Deleting removed content:** breaks INV-12 and leaves no way back after a mistake.
- **Restoring a course as published:** it would show students again content the teacher may still need to fix. The teacher publishes it.
- **Purging the website's cache on removal:** more moving parts for a few minutes of an empty-looking page whose lessons no longer play.

## Consequences
- An admin can remove the last visible lesson of a published course. The course stays published and shows no lessons; the teacher can add a lesson or hide it. Until then, edits to the course are refused as `course_incomplete`, as for any published course without a ready lesson.
- Reordering a live course still includes its removed lessons: moving them changes nothing for students.
- A removed sample lesson no longer counts for teacher approval.
- Emails are queued after the commit; a durable outbox (deferred for teacher approval) would cover these too.
