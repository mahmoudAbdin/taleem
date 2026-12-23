# Development log

Every step taken on Taleem, newest first. Each entry says **what** was done, **why**, the **commands** used, and **how it was checked**.

---

## 2026-12-23 — Step 36: An audio player of our own, with sound bars and volume

**Why:** the founder asked for an advanced audio player that shows the volume going up and down. Before, sound lessons used the browser's plain audio bar.

**What changed**
- **New `components/audio-controls.tsx`:**
  - Sound bars that rise and fall from a middle line with the lesson's sound. Where hls.js plays the lesson, they read the real sound through the Web Audio API. Its sound comes from the page itself, so the browser allows this.
  - On iPhones the bars move by themselves: there the address belongs to the media server, and reading it would silence the lesson.
  - Played bars are dark.
  - A position bar that also shows what is loaded.
  - A large play/pause button and back and forward 10 seconds.
  - Speed, mute and a volume bar. The volume is hidden where the phone keeps it to its own buttons.
  - Keys: Space or K, M, ←/→, ↑/↓.
- **`player.tsx`:** sound lessons use these controls instead of the browser's own bar. Videos keep theirs.
- **Supporting pieces:** five new drawings (skip back, skip forward, volume, low volume, muted); a `.range` style for the bars in `globals.css`; player texts `play`, `pause`, `mute`, `unmute`, `volume` and `position` in Arabic and English.
- **[DESIGN.md](branding/DESIGN.md):** a new "Audio player" part, and the Player line updated.

**Commands**

```powershell
docker compose -f docker-compose.dev.yml exec web npx tsc --noEmit
```

```powershell
docker compose -f docker-compose.dev.yml exec web npm run lint
```

**How it was checked:** type check and lint clean. In the browser pane, on the public course page's lesson popup:
- The lesson starts playing and the middle bars follow its sound (the test file is a single tone).
- Played bars turn dark.
- Pause works. M mutes, and the volume drawing and slider follow. ← goes back 10 seconds.

A 20-second test video (made with FFmpeg) was added to the local "الكهرباء للصف الثالث" course. It opens as sound only with the new controls, and "Clear video" shows the picture with the browser's video bar.

**Problems found and fixed**
- The linter refused state set directly in an effect, so the first reading waits one frame.
- The controls had the same React key as the audio element, which showed a duplicate-key warning; they now have their own key.
- The skip buttons were small and were made larger.

---

## 2026-12-23 — Step 35: Design guide checked on every screen

**Why:** the founder asked to make sure design guide v2 is applied to the whole system.

**How it was checked**
- **Code search** for old patterns: browser `confirm` pop-ups, up/down buttons, colours or shadows written by hand, a `<main>` inside the app shell, and old button names. Two old button names were still used: `quiet` in the player and `quietOnDark` on the start page.
- **Every screen opened in the browser pane**, signed in as each role:
  - **Admin** (two-step code made from the local test key): home, teachers, a teacher review, an admin course, subjects; also subjects at 375px.
  - **Student:** home, My learning, playing a free lesson in the public course popup, then the "continue learning" card.
  - **Teacher:** My teacher page.
  - **Signed in or out:** the start page, sign-up, log-in, verify email, the public course and teacher pages, and an unknown address.

**What was fixed**
- **Not found:** an unknown address such as `/ar/nothing-here` showed Next.js's black default 404. A catch-all route (`app/[lang]/[...missing]/page.tsx`) now sends such addresses to Taleem's own screen, under the top bar. The dev server prints an "instant" notice for it, which is expected for a page whose job is to say "not found".
- **Side menu:** on an admin course screen it marked "Home". A menu item can now also cover related pages, so Teachers stays marked there.
- **Top bar:** it showed "My account" on admin pages but not on account pages. It is now left out across the whole app shell.
- **Tab titles:** the Teachers list and the teacher review said "Teachers waiting for approval"; they now say "Teachers".
- **Button names:** the old `quiet` and `quietOnDark` names were replaced and removed from `ui.tsx`.
- **[DESIGN.md](branding/DESIGN.md):** now records the top bar inside the shell, which menu item stays marked, and the not-found screen.

**Commands**

```powershell
docker compose -f docker-compose.dev.yml restart web
```

```powershell
docker compose -f docker-compose.dev.yml exec web npx tsc --noEmit
```

```powershell
docker compose -f docker-compose.dev.yml exec web npm run lint
```

**Result:** type check and lint clean, every screen matches the guide, and no page scrolls sideways at 375px. In the dev database the local test student's email was marked verified, because its first email code had expired.

---

## 2026-12-23 — Step 34: Design system v2 and every screen rebuilt to it

**Why:** the founder found the old design guide hard to follow and the screens hard to use. On the course screen the details sat on the page, "Add lesson" was unclear, each lesson had separate play and edit buttons, and lessons were reordered with up and down buttons. They asked for one new way of designing, applied to every screen.

**What changed**
- **[DESIGN.md](branding/DESIGN.md) v2**, rewritten as a guide you can look things up in: principles; foundations (new tokens: `line`, `error-soft`, radius 6/10/16, `shadow-raised` for floating things only); layout (the two kinds of screens, the top bar, the new **app shell**, page head, cards and columns); components; a **patterns table** (create = head button → modal, view = click the row → modal, edit inside that modal, delete = confirm modal, reorder = drag handle, success = toast, plus empty states and skeletons); screen by screen; words; a checklist before a screen is done. Recorded in [ADR 0019](decisions/0019-design-system-v2.md).
- **Shared parts** (`apps/web/src/components`):
  - `ui.tsx`: more button looks, `PageHead`, `Modal` sizes sm/md/lg (a nested dialog's close no longer closes its parent), `ModalFoot`, `ConfirmModal` (with a `primary` look for approve and restore), `Card`, `Badge`, `Notice`, `EmptyState`, `Skeleton`, `SettingRow`, `ProgressBar`, `FilePicker` (drop zone), `toast()` with `Toaster`. `useView` now uses `useSyncExternalStore`.
  - New `sortable.tsx`: `SortableList`, with a drag handle at the start of each row, pointer drag, arrow keys on the handle, and the new place read aloud.
  - New `shell.tsx`: `AppShell`, wrapped around `/account/*` and `/admin/*` by two new layouts. On desktop it is a side menu with the person's role; on phones it is a row of tabs. Signed-out visitors are sent to log in.
  - `icons.tsx`: 10 more drawings.
- **Teacher course screen:** the course details are in a modal (the "Details" button and "Edit details" on the summary card). "+ Add lesson" opens a modal with a file drop zone, and its title is filled from the file name. Lessons are rows with a drag handle and no buttons; clicking a row opens the lesson in a modal where it plays at once, with "Edit" and "Delete lesson" (asks first). A publish checklist sits on the side.
- **My courses, account home, new Settings page** (`/account/settings`: profile, sign-in and security with modals, log out), **My teacher page, My learning**, a **student home** with continue-learning cards, and admins sent from `/account` to `/admin`.
- **Admin:** home, the teachers list and review (approve and reject in modals), the course screen (lessons open in a modal; remove and restore with a reason), subjects (add and edit in modals, reorder by dragging), the join page.
- **Public and entry pages:** course and teacher cards, search with subject chips, the public course page with the player in a modal, teacher pages, not found, the top bar (shows where you are), and log-in, sign-up and the other entry screens on a split layout.
- No `window.confirm` is left; every success shows a toast. No API changes.

**How it was done:** I wrote the guide, the shared parts and the shell, then four helper agents rebuilt the screens in parallel (course screens, account, admin, public and entry). I then reviewed their reports and fixed the shared problems they found.

**Commands**

```powershell
docker compose -f docker-compose.dev.yml exec web npx tsc --noEmit
```

```powershell
docker compose -f docker-compose.dev.yml exec web npm run lint
```

```powershell
docker compose -f docker-compose.dev.yml restart web
```

**How it was checked:** type check and lint both clean. Every main page answers 200. In the browser pane, signed in as the local test teacher, at 1440px:
- My courses and the shell menu.
- A course screen: the Details modal; "Add lesson" with two test audio files made with FFmpeg (uploaded, converted, toast shown, checklist ticked).
- Dragging lesson 2 above lesson 1, which stayed in that order after a reload.
- Clicking a lesson: it plays in the modal, Edit shows the form and Back, Delete asks first, and Escape closes only the confirmation.
- Account home with its steps, and Settings.

At 375px the course screen, the start page and the course search have no sideways scrolling. The English (left-to-right) course screen and log-in page were also checked.

**Problems found and fixed**
- The new Settings page answered 404: the dev server had not noticed the new folder, so the web container was restarted.
- `useView` set state inside an effect (lint), so it now uses `useSyncExternalStore`.
- The drag list read a ref while drawing and used `aria-description` (lint), so the drag start is now kept in state and the hint is linked with `aria-describedby`.
- Closing a confirmation inside a modal also closed the modal, so Modal now acts only on its own close event.
- `usePathname` in the shell warned that it was outside Suspense, so the layouts now wrap the shell in `Suspense`.
- The My learning tab title read "My courses"; it now uses the menu name.
- To upload lessons, the local test teacher's email was marked verified in the dev database.

**Not checked:** the admin screens in the browser, because they need the admin's two-step code. They pass the type check and lint.

**Left for later:**
- A `dangerSecondary` button look.
- `useRequest.reset()`.
- `FilePicker` `busy`.
- Moving `pageWidth` out of the client file. Three server pages keep a copy of its classes.

---

## 2026-12-23 — Step 33: Top bar knows who is signed in; simpler account settings; teacher page in a modal

**Why:** the founder, signed in, clicked the logo and the start page offered "Log in". They also asked to drop the email language choice, to open "Edit my page" as a modal, and to move signed-in devices out of the way.

**What changed**
- **Top bar** (`components/header.tsx`): it asks `GET /me` in the browser and shows "My account" to signed-in people and "Log in" to others, on every page. Before, the start page always said "Log in" and other pages always said "My account". The link is hidden (not removed) until the answer, so nothing jumps.
- **Profile:** only the name (and the students' visit switch). Saving sends the page's language as `locale`, so emails follow the language the person uses Taleem in. (The admin page's own language choice is unchanged.)
- **Sign-in and security:** a third line, "Signed-in devices", with "Manage", which opens the device list in a modal. The separate devices block is gone.
- **Edit my page:** on My account, "Edit my page" (top, the "page is live" block, and the "Do it now" of steps done on the teacher page) opens the editor in a new wide modal (`Modal wide`, 840px on the light background). `TeacherPageParts` is shared by the modal and the `/account/teacher-page` page. Closing the modal reloads the teacher's profile, so the steps and the state on top follow what was saved.
- [DESIGN.md](branding/DESIGN.md) and [ADR 0018](decisions/0018-modals-for-short-tasks.md) record these; texts `account.manage|devicesText` in Arabic and English.

**Commands**

```powershell
docker compose -f docker-compose.dev.yml exec web npx tsc --noEmit
```

```powershell
docker compose -f docker-compose.dev.yml exec web npm run lint
```

**How it was checked:** type check clean; lint found an unused import, removed, then clean. In the browser pane, signed in as the local test teacher: the start page's top bar shows "حسابي"; My account has no language choice; "تعديل صفحتي" opens the editor in the wide modal and Escape closes it; "إدارة" opens the device list in a modal. The signed-out case was not opened in the browser.

---

## 2026-12-23 — Step 32: Modals, and a clearer "My courses"

**Why:** the founder found the pages hard to follow and navigate: every task opened a new page or a form inside the page. They asked for modals for small tasks and a courses screen with a grid or list and "New course" as a button at the top that opens a popup.

**What changed**
- **`Modal`** (`apps/web/src/components/ui.tsx`): the browser's own `<dialog>`, centred and at most 560px on wide screens, a sheet from the bottom on phones; closes with its button, Escape or a press outside; a short CSS rise (off with reduce motion) and a still page behind it (`globals.css`). Choice recorded in [ADR 0018](decisions/0018-modals-for-short-tasks.md).
- **`PageHead`**: the title with a short line under it and the page's main action at the reading end.
- **My courses** (`account/courses/my-courses.tsx`): a trail back to My account, the title with "Courses: 2", and "+ New course" at the top, which opens a modal (title and subject) and then goes to the new course. The courses show as a **grid of cards** (picture with its state label on it) or a **list of rows**, with a switch the browser remembers, and state filters ("All", "Published", "Draft"…) when there are two states or more. With no courses: a centred block with "Start your first course" and the button.
- **My account:** the "New course" buttons open the same modal; the course cards are the shared `CourseTile`; email and password are one "Sign-in and security" block with each value and a "Change" button that opens its modal (instead of two fold-out blocks).
- New icons `plus`, `close`, `grid`, `list`, `forward`; new texts in Arabic and English (`common.close`, `myCourses.*`, `account.security|password|change`).
- [DESIGN.md](branding/DESIGN.md): rules for "easy to follow", the page title row, modals, lists of the person's own things, state labels, security settings, and the modal's movement.

**Commands**

```powershell
docker compose -f docker-compose.dev.yml exec web npx tsc --noEmit
```

```powershell
docker compose -f docker-compose.dev.yml exec web npm run lint
```

**How it was checked:** type check and lint clean. In the browser pane as the local test teacher `new.teacher@taleem.test`: the empty state at 1440px; "New course" opens the modal, Escape closes it and returns focus to the button, Enter reopens it, and creating "النحو للصف الثالث" opened its course page; with two courses the grid and the list both show, and the list choice was still there after reloading at 375px (no sideways scrolling, `scrollWidth` 375); the modal is a bottom sheet at 375px; on My account the password modal opens and closes with Escape.

**Problems found and fixed:** the modal inside the centred empty block inherited centred text (fixed with `text-start` on the modal); the soft green "draft" label disappeared on the soft green picture (labels on pictures turn white); "2 دورة" was wrong Arabic, so the count reads "عدد الدورات: 2" like the lesson count.

---

## 2026-12-23 — Step 31: Full-width pages and a teacher home on "My account"

**Why:** the founder found the teacher's account page poor and too narrow (a 480px column in the middle of a wide screen), and asked for every page to use the full screen and fit small screens.

**What changed**
- **Design rules** ([DESIGN.md](branding/DESIGN.md)): every page fills the width up to 1160px with 20px margins on phones and 24px from 1024px; no narrow columns on wide screens; phone first, columns become one column on phones; forms at most 640px and text about 65 characters a line inside wide pages. The old "account and admin pages: one column at most 480px" rule is replaced, and the new "My account", "teacher's way to students" and "courses on the teacher's home" patterns are written down.
- **`Panel`** (`apps/web/src/components/ui.tsx`), used by every account and admin page, now uses the shared `pageWidth` (1160px) instead of 480px. `Form` is at most 640px wide so fields don't stretch.
- **My account** (`account/account.tsx`): a dark green top with the person's name, role and email; below, the person's work beside a 400px settings column (one column on phones, work first).
  - **Teachers** also get their photo, the state of their page ("Draft", "Under review", "Approved", "Needs changes"), "New course" and their page link in the top; a **"Your way to students"** checklist of 7 steps (email, page details, a lesson, ID, sample, sending, approval) built from `GET /me/teacher-profile` and `GET /me/courses`, with a progress bar, the rejection reason if any, and one "Do it now" button on the next step; it becomes "Your page is live" once approved; and up to six **course blocks** with picture, subject, lessons and state.
  - Students and admins get their shortcuts in a block. No API change.
- New texts `account.hello|settings|shortcuts` and `teacherHome.*` in Arabic and English.

**Commands**

```powershell
docker compose -f docker-compose.dev.yml exec web npx tsc --noEmit
```

```powershell
docker compose -f docker-compose.dev.yml exec web npm run lint
```

**How it was checked:** web type check and lint are clean. In the browser pane: `/ar/account` as an approved teacher and as a new draft teacher (signed up locally as `new.teacher@taleem.test`) at 1440px, `/en/account` at 1440px, and `/ar/account` at 375px with no sideways scrolling (`scrollWidth` = 375); `/ar/account/teacher-page` and `/ar/account/courses` show the wider frame with forms held at 640px.

---

## 2026-12-23 — Step 30: Content removal by admins (E06, part 2)

**Why:** admins had no way to take down a course or lesson that breaks the rules; the `removed` course state existed but only tests could set it. Plan: [plan-e06-content-removal.md](initiative-taleem-v1/plan-e06-content-removal.md); it closes the E06 entry in [deferred work](initiative-taleem-v1/deferred-work.md).

**What changed**
- **Database:** `courses` and `lessons` get `removal_reason`, `removed_at` and `removed_by`. Migration `content-removal`.
- **One lesson filter for students:** `studentLesson` (ready and not removed, `src/courses/lesson-filter.ts`) replaces the separate `state = 'ready'` checks in the course page, cards and counts, the player, `/me/learning`, saving progress, the sample-lesson choice and the "keep one ready lesson" rule. `/me/learning/courses/:id` now answers 404 for a course students can't see.
- **API for admins** (two-step login): `GET /admin/courses/:id` (any state, every lesson), `POST /admin/courses/:id/remove` and `/restore`, `POST /admin/lessons/:id/remove` and `/restore`. A reason (1–500 characters) is required to remove. Each change commits with its `admin_audit` row (`course.removed`, `course.restored`, `lesson.removed`, `lesson.restored`). New error codes: `lesson_removed`, `not_removed`. `GET /admin/teachers/:id` now lists the teacher's courses.
- **Teacher side:** a removed course refuses edit, publish, unpublish, cover, reorder, new lessons and delete (`409 course_removed`); a removed lesson refuses rename, re-upload and delete (`409 lesson_removed`). `MyCourse` and its lessons carry `removalReason` and `removedAt`.
- **Emails:** course removed, lesson removed, course restored, lesson restored, in Arabic and English, naming the course or lesson, with the reason and a link to the editor.
- **Website:** admins on a public course page see "Remove the course" and "Remove the lesson" (loaded in the browser, since the page is cached); `/admin/courses/[id]` removes and restores the course and each lesson and plays lessons; the teacher review page lists the teacher's courses; the teachers list can show approved and rejected pages too. The teacher editor shows the removal with its date and reason, a removed course read-only, and a removed lesson with its reason and no actions. Arabic and English.
- Choices recorded in [ADR 0017](decisions/0017-content-removal.md).

**Decided by the founder:** admins can restore (a course comes back unpublished); the entry point is the course page; the website's 5-minute course page cache is accepted; the email names the course or lesson.

**Commands**

```powershell
docker compose -f docker-compose.dev.yml exec api npm run db:generate -- --name=content-removal
```

```powershell
docker compose -f docker-compose.dev.yml exec api npm run db:migrate
```

```powershell
docker compose -f docker-compose.dev.yml exec api npm run test:e2e
```

```powershell
docker compose -f docker-compose.dev.yml exec api npx vitest run --exclude src/media/media-token.spec.ts
```

```powershell
docker compose -f docker-compose.dev.yml exec api sh -c "npx tsc --noEmit && npx oxlint src/ test/"
```

```powershell
docker compose -f docker-compose.dev.yml exec web sh -c "npx tsc --noEmit && npm run lint"
```

**Checked**
- 98 end-to-end tests pass, 7 of them new in `admin-courses.e2e-spec.ts`, one per row of the plan's matrix (remove a course, remove a lesson, no reason, twice, the teacher trying to undo, the teacher's view, a student in the middle of the course, restore a course, restore a lesson, not allowed). `courses.e2e-spec.ts` now removes through the admin route instead of writing to the database. 2 files are skipped as before (conversion and uploading in parts need more services).
- Unit tests: 14 pass. Types, lint and formatting are clean for the API; types and lint for the website.
- In the browser, with generated test accounts on the development server: the admin (English, desktop) saw the admin tools on the course page, removed a lesson and then the course with reasons; the course left search, its page and the player (404), `admin_audit` held both rows, and both emails arrived in Mailpit in Arabic. The teacher (Arabic, phone size) saw the removed course read-only with its date and reason, and after the admin restored it, the removed lesson marked with its reason and no actions.

**Not checked in the browser:** the restore buttons and the teachers list switch (tested through the API), and the course page during the 5-minute cache.

**Problems found and fixed**
- The running dev API had not applied the new migration (it applies them when it starts, and it only reloaded): `npm run db:migrate` fixed it.
- The website dev server did not see the new `admin/courses/[id]` route until it was restarted (as in Step 29).
- An English reason inside an Arabic notice put its full stop at the wrong end once it wrapped: the reason now has its own line with its own direction.
- Prettier, run on the whole API, reformatted three files this step doesn't touch; they were put back.
- After review (the founder renegotiated the plan: a never-published course returns as a draft, reordering a live course with removed lessons is allowed, play links already given out work until they expire): the course-restored email now says "a draft again" for a draft; a lesson write and a new lesson can no longer land after their course is removed (the lesson write checks the course in its guarded update, the new lesson locks the course row), and a write that loses to a removal answers `lesson_removed` or `course_removed`; lessons of a removed course are no longer offered or accepted as a sample; the lesson remove form keeps its error in view; switching the teachers list starts it afresh; the OpenAPI text, the admin page, the README and ADR 0017 no longer say lessons "stop at once": a play link given out before the removal works until it expires (up to 2 hours). New e2e assertions for reordering both ways, the sample and the draft email.

---

## 2026-12-23 — Step 29: Teacher approval by admins (E06, part 1)

**Why:** only a development command could approve teachers, so no teacher could become visible in production. The founder split E06 and asked for teacher approval first; removing courses is in [deferred work](initiative-taleem-v1/deferred-work.md). Plan: [plan-e06-teacher-approval.md](initiative-taleem-v1/plan-e06-teacher-approval.md).

**What changed**
- **Database:** `teacher_profiles` gets the ID document (key, type read from the bytes, upload time), the sample lesson, and `reviewed_by`. Migration `teacher-approval`.
- **Storage:** a fourth, private area `identity` (`R2_BUCKET_IDENTITY`). The media worker never gets it. In development a separate route, `/api/v1/identity-files`, accepts signed uploads and serves signed views.
- **API for teachers:** upload an ID document (`POST /me/teacher-profile/id-document/uploads`, then `PUT /me/teacher-profile/id-document`), list ready lessons (`GET /me/teacher-profile/sample-lessons`) and choose a sample (`PUT /me/teacher-profile/sample-lesson`). Sending the page now needs both, and both are fixed once it is sent.
- **API for admins** (two-step login): `GET /admin/teachers` (waiting, oldest first), `GET /admin/teachers/:id`, `POST /admin/teachers/:id/id-document-link` (5 minutes), `POST /admin/teachers/:id/approve` and `/reject` (with a reason). Each decision and each ID view writes an `admin_audit` row; a second decision gets `409 not_pending`. New error codes: `invalid_id_document`, `id_document_too_large`, `invalid_sample_lesson`, `not_pending`.
- **Emails:** approved, and rejected with the reason and a link to the page, in Arabic and English.
- **Nightly job:** deletes ID documents 30 days after the decision and 90 days after an upload that was never sent, and unused uploads after a day.
- **Website:** the teacher's Approval section has the ID upload and the sample choice; the admin page links to "Teachers waiting", with a page per teacher: details, "Open the ID", the sample in the player, approve and reject. Arabic and English.
- **Removed:** `npm run teacher:review` and `review-teacher.ts`. Tests approve through the admin API (`approve()` in `test/support/people.ts`).
- Choices recorded in [ADR 0016](decisions/0016-teacher-approval.md).

**Decided by the founder:** the sample is one of the teacher's own lessons; the rejection email includes the reason; ID documents are deleted after 30 and 90 days (to be confirmed by legal advice).

**Commands**

```powershell
docker compose -f docker-compose.dev.yml exec api npm run db:generate -- --name=teacher-approval
```

```powershell
docker compose -f docker-compose.dev.yml exec api npm run test:e2e
```

```powershell
docker compose -f docker-compose.dev.yml exec api npx oxlint src/ test/
```

**Checked**
- 91 end-to-end tests pass (8 new in `admin-teachers.e2e-spec.ts`, the teacher tests changed to the new rules); 2 files are skipped as before (conversion and uploading in parts need more services). Every row of the plan's matrix has a test, including an expired ID link, a ZIP named `.jpg`, a 12 MB file and the deletion periods.
- Unit tests: 14 pass, including the new storage test (the identity bucket is private, and the worker's storage has no identity area). `media-token.spec.ts` can't run inside the API container, because `apps/delivery` is not mounted there; unchanged by this step.
- Types, lint and formatting are clean for the API; types and lint for the website (inside its container).
- In the browser, with generated test accounts: a teacher (Arabic, phone size) uploaded a generated ID picture, chose a sample lesson and sent the page; the admin (English, desktop) signed in with two steps, opened the ID through its link, played the sample and approved. The teacher and the course then appeared in student search, the approval email arrived in Mailpit in Arabic, and `admin_audit` held the view and the decision.

**Not checked:** a real R2 identity bucket (signed links, CORS, the `incoming/` rule), HEIC from a real iPhone (tested with generated bytes), and the rejection screens in the browser (tested through the API).

**Problems found and fixed**
- The browser pane blocks the window that "Open the ID" opens; real browsers allow it because it opens on the click. The page also shows the link, so it works either way.
- The admin page showed the teacher's Arabic bio in an English page with its punctuation at the wrong end: the text now takes its own direction.
- The website dev server did not see the new admin pages until it was restarted (new folders through the Windows mount).
- After review: admins can no longer open the ID of a page that was never sent; a malformed list cursor starts from the beginning instead of failing; a new ID document is saved only if the old one is still the one on the page, and the nightly job also deletes files under `documents/` that no page names; the job clears the row before the file, never for a page waiting for a decision, and one failing row no longer stops the run; a decision stands even if its email can't be queued; the sample picker always shows a lesson that can be chosen.

---

## 2026-12-23 — Step 28: Learning (E04)

**Why:** the founder asked for E04 next, before E06 and E05. A student plays lessons on a weak connection, sees their courses, and continues where they stopped.

**What changed**
- **Database:** tables `lesson_progress` and `play_counts`.
- **API:** `/me/learning` (courses I started), `/me/learning/courses/:id` and `/me/learning/lessons/:id` (read and save my place), `/play-reports` (how a lesson started) and `/admin/play-reports` ([ADR 0015](decisions/0015-progress-and-play-counts.md)).
- **Who may open paid lessons** is decided in one new class, `CourseAccess`, ready for subscriptions.
- **Player:** continues at the saved place, remembers sound or video on this device, speed, 10 seconds back and forward, controls on the phone's lock screen, a button for the next lesson, a message with "sound only" when the connection is slow, and more patience before it gives up. It starts again by itself when the internet returns, and gets new links before the old ones end.
- **Website:** "My courses" for students (`/account/learning`), finished lessons and "continue" on the course page, and how lessons start on the admin page. Arabic and English.

**Not finished without E05:** "a paid lesson after subscribing", the second part of this epic's "done when". There are no subscriptions yet. "My courses" shows the courses a student started; subscribed courses join it in E05.

**Commands**

```powershell
npm run db:generate -w apps/api -- --name learning
```

**Checked**
- All 88 end-to-end tests (4 of them new) and 15 unit tests (4 new) pass. Types and lint are clean, and the API, worker and website production images build.
- In the browser, with a sample student: play, skip, change speed, finish, next lesson, close and continue from "My courses". On phone size in Arabic, on desktop in English, and signed out.
- Weak connection, imitated in the browser: held pieces (message, then it continued), an expired link, a link renewed while playing, and saving after the internet returned.

**Not checked:** a real iPhone, a real slow connection, the lock screen on a real phone, and the new part of the admin page in the browser (its data is tested).

**Problems found and fixed**
- A pressed lesson did not start by itself in development, where React runs each closing step once at the start.
- A lesson opened from "My courses" was below the visible part of the page. The page now moves to it.

---

## 2026-12-23 — Step 27: Courses and lessons (E03)

**Why:** the third epic. A teacher creates a course, uploads sound and video lessons, marks some as free and publishes it.

**What changed**
- **Database:** tables `courses` and `lessons`.
- **API for teachers** (`/me/courses`, `/me/lessons`): create, change, order, publish, hide and delete. Publishing needs a description of 30 characters and one ready lesson, and a published course can't lose them. A course that was ever published can be hidden, not deleted. Uploading needs a verified email.
- **API for everyone:** `/courses` (search by title, teacher and subject), `/courses/:id` and `/lessons/:id/play`. Only published courses of approved teachers are found (INV-7, INV-10). Free lessons play for everybody. Paid lessons play only for their teacher and admins until subscriptions exist (INV-3, E05).
- **Uploading:** in 10 MB parts straight to storage, 3 at a time. A failed part is sent again alone, and the same file continues where it stopped. With local files: one request.
- **Media worker:** a second program from the same code, in its own container, converts each lesson with FFmpeg ([ADR 0014](decisions/0014-lesson-conversion.md)). A teacher is told why a file was refused.
- **Links** to lessons work for 2 hours (INV-6). `apps/delivery` holds the small Cloudflare program that checks them in production.
- **Website:** my courses and the course editor (`/account/courses`), course search (`/courses`), the course page with a simple player, and courses on the teacher page. Arabic and English.
- **Clean-up:** every night, lessons whose file did not arrive within a week are closed.
- A subject that a course uses can't be deleted, like one that a teacher has.

**Decided by us, for the founder to confirm:** the limits of 200 lessons a course, 100 courses a teacher and 6 hours a lesson; changes to a published course are live at once.

**Not in this step**
- The full player with progress (E04), subscriptions (E05), removing courses and the teacher approval page (E06).
- The delivery program is not deployed: there is no Cloudflare account or media domain yet.

**Commands**

```powershell
npm install hls.js -w apps/web
```

```powershell
npm run db:generate -w apps/api -- --name courses-and-lessons
```

```powershell
docker compose -f docker-compose.dev.yml up -d --build
```

**Checked**
- 84 end-to-end tests (13 of them new: 8 for courses, 4 for conversion, 1 for uploading in parts) and 11 unit tests pass. Types and lint are clean. The API, worker and website production images build, and the worker's starts and checks its settings.
- In the browser, with a sample teacher: create a course, upload a sound and a video lesson, publish, and play a free lesson. Changing from sound to light and clear video keeps the place. On phone size in Arabic, on desktop in English.
- Uploading in parts in the browser, against a local stand-in for R2: a 65 MB file with one part failing, a stop, and a page reload after 3 of 7 parts: only the 4 missing parts were sent. A 45-second video was also converted through it.
- Data rates on generated videos (in ADR 0014).

**Not checked:** real R2 buckets, the delivery program on Cloudflare, a real iPhone, a slow connection in Sudan, files of several GB, and **real lessons**. The media design asks for five real lessons to be tested at 240p before this epic counts as finished.

**Problems found and fixed**
- The planned HE-AAC sound can't be made with the FFmpeg we install. Ordinary AAC is used.
- Two test runs at the same time shared one Redis database and emptied each other's queues. `TEST_REDIS_OFFSET` keeps them apart.
- After the last part, the page said "upload not completed" for a moment. The progress now stays until the new state is loaded.
- The browser's own file button appeared in the browser's language. It has our own button now.

---

## 2026-12-23 — Step 26: Admins manage the subjects

**Why:** the founder asked for subjects to be data that the admin controls, not a fixed list.

**What changed**
- **Database:** `subjects` has a `hidden` column, and a name can be used only once in each language.
- **API:** `/admin/subjects` to list, add, rename, hide, show, reorder and delete, for admins with two-step login. Every change is recorded with the admin's id. A subject that a teacher has can only be hidden ([ADR 0013](decisions/0013-subjects-managed-by-admins.md)). The code moved to `apps/api/src/subjects/`.
- **Website:** the page `/admin/subjects`, in Arabic and English, with a link from the admin page.
- Subject lists are kept for a minute instead of an hour, so changes appear within minutes.
- The 10 subjects of Step 25 are now only a starting list.

**Commands**

```powershell
npm run db:generate -w apps/api -- --name subjects-by-admins
```

**Checked**
- 71 end-to-end tests pass, 6 of them new: adding and renaming, used names, hiding without taking a subject from its teachers, deleting, reordering, and refusing everybody who is not an admin. 9 unit tests pass. Types and lint are clean, and both production images build.
- In the browser with a temporary admin, removed afterwards: a used name, then add, move, rename, hide, show and delete, on phone size in Arabic. The list also on desktop in English. After signing out, the page leads to login.

**Problems found and fixed**
- The drawing for a subject was looked up among all drawings, so a new subject called "Search" would have got the search drawing. Only subject drawings are used now, and a book for the rest.

---

## 2026-12-23 — Step 25: Teacher profiles and search (E02)

**Why:** the second epic. A teacher builds a public profile, and students find approved teachers by name and subject.

**What changed**
- **Database:** tables `subjects` (10 Sudan Certificate subjects, added by the migration), `teacher_profiles` and `teacher_subjects`.
- **API for teachers** (`/me/teacher-profile`): read and change the profile, upload or remove the photo, send it for approval. Sending needs a verified email, a bio of 50 characters, years of experience and a subject. Changes to an approved page are live at once.
- **API for everyone:** `/subjects`, `/teachers` (search and pages of results) and `/teachers/:id`. Teachers who are not approved, or are suspended, answer "not found" (INV-10). The search treats أحمد and احمد, or فاطمة and فاطمه, as the same.
- **Files:** `STORAGE_DRIVER` chooses a local folder or Cloudflare R2. The API refuses to start in production without R2. Photos become three small WebP copies without hidden data, and the original is deleted ([ADR 0012](decisions/0012-photos-in-the-api.md)).
- **Website:** search page (`/teachers`), teacher page (`/teachers/<id>`) and the teacher's own editor (`/account/teacher-page`), in Arabic and English. Links to them in the header, account page and start page.
- **Approval:** no admin page yet, that is E06. `npm run teacher:review` approves or rejects in development and refuses in production.

**Not in this step**
- Courses on the teacher page and search by course: courses arrive with E03.
- Course images, planned for E02, move to E03 with the courses themselves.
- The subject list is our assumption. The founder must confirm it.

**Commands**

```powershell
npm install @nestjs/storage sharp -w apps/api
```

```powershell
npm run db:generate -w apps/api -- --name teacher-profiles
```

```powershell
docker compose -f docker-compose.dev.yml up -d --build
```

**Checked**
- 65 end-to-end tests pass, 12 of them new: draft to approved, hidden until then, rejection, suspended teachers, permissions, photos (location removed, fake images and other people's files refused), Arabic spelling, subjects and paging. 9 unit tests pass, 2 of them new for the storage settings. Types and lint are clean.
- In the browser with a test teacher: refused photo before verifying the email, then verify, upload, fill in with Arabic digits, save, send, approve, and open the public page. Search and teacher pages in both languages, on phone and desktop sizes.
- Both production images build. In the API image the photo library works and local storage is refused. The production website shows the search and teacher pages against the dev API.
- **Not checked:** real R2 buckets (only the links are tested), so the full production-like stack was not started; a real iPhone.

**Problems found and fixed**
- The header reads the page address, which is not known in advance on teacher pages, so Next.js refused to prepare them. The header now follows behind a green bar of the same height.
- Next.js cancels some requests while it prepares pages, and the search page logged these as errors. It now lets them pass.
- The dev website answered 404 for the new pages until its container was restarted. Added to the Docker guide.

---

## 2026-12-23 — Step 24: The first phone returns, with smoother movement

**Why:** after trying four other drawings (Steps 20 to 23), the founder chose the first phone from Step 19, with smoother movement.

**What changed**
- The phone from Step 19 is back: it rises from the bottom in front of the sun, with a wave on its screen, five lessons and floating subject tiles (`apps/web/src/app/[lang]/_start/hero.tsx`). The 3D phone and its exception in [DESIGN.md](branding/DESIGN.md) are removed.
- The wave no longer moves inside its drawing. It is a layer of its own that slides by exactly one wave, a little slower than before. The phone, tiles and playback bar are also separate layers (`.smooth` in `globals.css`).
- The subject drawings start when they are scrolled into view and pause when they leave it (`_start/subjects.tsx`).

**Commands**

```powershell
npm run build -w apps/web
```

**Checked**
- Types, lint and the production build are clean.
- Measured on the production build in Chrome without a window, at the top of the page: layout calculations in 5 seconds went from 453 to 0 after pausing the unseen drawings. No frame took longer than 7 ms before or after, so the stutter itself was not reproduced here. It must be judged by eye on the founder's screen and on a phone.
- By hand in the browser: Arabic at 1281px and 375px; a subject drawing starts when scrolled to.

**Problems found and fixed**
- The pendulum in the subjects section kept swinging while out of sight, which made the browser recalculate the page layout on almost every frame.

---

## 2026-12-23 — Step 23: A 3D phone with a teacher at the board

**Why:** the founder asked for no floating items around the phone, a phone that looks real and 3D, and a teaching board on its screen with an animated stick explaining it.

**What changed**
- The subject tiles around the phone are removed.
- The phone is tilted, with a metal side, side buttons, camera, soft shadow and light on the glass. It turns towards the headline in both languages. This is the one exception to the flat style, noted in [DESIGN.md](branding/DESIGN.md).
- On the screen a stick-figure teacher walks along a board, points with a stick and talks. A 15-second loop explains a wave in three parts: crest, wavelength and amplitude, each with a caption (`apps/web/src/app/[lang]/_start/hero.tsx`, texts in `apps/web/src/i18n/home.ts`).
- Each moving part is its own layer and only moves, turns or fades, so the browser does not redraw the lesson. CSS only: no image, video or package.

**Commands**

```powershell
npm run build -w apps/web
```

**Checked**
- Types, lint and the production build are clean.
- By hand in the browser: all three parts of the lesson in Arabic at 1281px; Arabic and English at 375px, no sideways scrolling. Smoothness must be judged by eye on a real screen and phone. The teacher has no sound.

---

## 2026-12-23 — Step 22: The phone returns, centred and floating

**Why:** the founder did not choose the circling subjects from Step 21 and asked for the phone again, floating and centred.

**What changed**
- The whole phone now floats in the middle of the sun, above the pyramids, instead of being cut off at the bottom. Subject tiles stand still around it (`apps/web/src/app/[lang]/_start/hero.tsx`).
- The wave on its screen is one wide drawing that slides sideways, and the playback bar is stretched, so the browser moves finished layers instead of redrawing. This is meant to remove the stutter reported before Step 20; it was not measured.
- The circling animation is removed. Motion rule updated in [DESIGN.md](branding/DESIGN.md).

**Commands**

```powershell
npm run build -w apps/web
```

**Checked**
- Types, lint and the production build are clean.
- By hand in the browser: Arabic at 1281px and 375px, English at 375px with no sideways scrolling. Smoothness must be judged by eye on a real screen and phone.

---

## 2026-12-23 — Step 21: Subjects circling inside the sun

**Why:** the founder did not like the pyramid of blocks from Step 20 and asked for the same subjects inside the sun, spinning slowly.

**What changed**
- The six subjects circle inside the sun, one turn a minute, around a graduation cap that stays still. Their names stay upright (`apps/web/src/app/[lang]/_start/hero.tsx`). The falling blocks are gone.
- Motion rule updated in [DESIGN.md](branding/DESIGN.md).

**Commands**

```powershell
npm run build -w apps/web
```

**Checked**
- Types, lint and the production build are clean.
- By hand in the browser: Arabic at 1281px at two moments of the turn, and at 375px. Smoothness must be judged by eye on a real screen and phone.

---

## 2026-12-23 — Step 20: New drawing at the top of the start page

**Why:** the founder saw the phone animation stutter. The likely cause is its endless wave, which the browser had to redraw continuously; this was not measured.

**What changed**
- The phone is replaced by a pyramid that builds itself from the six subjects, with a graduation cap landing on top, in front of the rising sun (`apps/web/src/app/[lang]/_start/hero.tsx`). It fits the headline "Climb to your Sudan Certificate".
- Each block moves once and rests; only the cap keeps floating slowly. The phone's styles and texts are removed. New rule in [DESIGN.md](branding/DESIGN.md).

**Commands**

```powershell
npm run build -w apps/web
```

**Checked**
- Types, lint and the production build are clean.
- By hand in the browser: Arabic at 1281px and 375px, finished and halfway through the building; English at 375px has no sideways scrolling. Smoothness itself must be judged by eye on a real screen and phone.

---

## 2026-12-23 — Step 19: Animated start page, and logo above the login form

**Why:** the founder found the start page plain and too focused on weak internet, and asked for richer, animated content. On the login page the top bar should go, with the logo above the form.

**What changed**
- **Start page rebuilt** around "Climb to your Sudan Certificate" (parts in `apps/web/src/app/[lang]/_start/`): a phone playing a lesson in front of the rising sun; six subjects, each with its own moving drawing; eight student features as blocks with small animations; a calculator for the teacher's 70% and a sample teacher page; four steps that climb like a pyramid, for students or teachers; promises, questions and what comes later. The data-use comparison and the weak-internet texts are gone.
- **Entry pages** (sign up, log in, verify, new password): no top bar; logo and language link above the form.
- The header stays at the top while scrolling.
- Movement is CSS only: no new package. Rules in the new Motion part of [DESIGN.md](branding/DESIGN.md).

The warning in Step 18 still holds: the page describes all of v1, so don't publish it before those features exist. The six subjects and the "later" list still need the founder's confirmation. The calculator shows no currency, because none is chosen (OQ-2).

**Commands**

```powershell
npm run lint -w apps/web
```

```powershell
npm run build -w apps/web
```

**Checked**
- Types, lint and the production build are clean.
- By hand in the browser: the start page in Arabic (375px, 1100px, 1280px) and English (1280px); all six subject drawings; both step lists; the calculator; login at phone and desktop width, sign-up at phone width.
- Reduced motion was only imitated, by removing the animation rules in the browser: the student and teacher parts showed complete. Not tried with the real device setting, on a real phone, or in Safari or Firefox.

**Problems found and fixed**
- Scroll animations inside the feature blocks stopped halfway: `overflow: hidden` made each block the scroller they follow. The blocks now use `overflow: clip`.

---

## 2026-12-23 — Step 18: Full start page and new form design

**Why:** the start page only had a title and two buttons, and the founder found the forms poorly designed.

**What changed**
- **Start page** (`apps/web/src/app/[lang]/page.tsx`): data use per hour with a drawing of the player, eight student features, the teacher side with the 70% share, steps to start, promises, what comes later, questions, and a footer. The header has links to these parts and to login. All drawings are part of the page, so there are no pictures to download.
- **Entry pages** (sign up, log in, verify, forgotten and new password): white form beside a dark green half with the pyramids; on phones, a strip of pyramids above. Student or teacher is chosen from two blocks with drawings. Fields have clearer focus and errors, an example email, and an eye button for passwords.
- "Join as a teacher" opens sign-up with *Teach* already picked.
- New rules in [DESIGN.md](branding/DESIGN.md).

**Before publishing the website:** the page describes the whole of v1, taken from the [PRD](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md). Only accounts (E01) work today. Do not put it online before E02 to E06 are built, or shorten it first. The data figures are the targets in the [media design](architecture/media-and-performance.md); check them against real lessons in E03.

**Commands**

```powershell
npm run lint -w apps/web
```

```powershell
npm run build -w apps/web
```

**Checked**
- Types, lint and the production build are clean.
- By hand in the browser: the start page in Arabic (375px and 1280px) and English (320px and 1920px); sign-up, login and verify pages; empty-form errors; a real sign-up through the new form up to the verify page. The API was not changed.

**Problems found and fixed**
- On wide screens the pyramids were cut off at the top; the drawing now keeps its shape.
- On the verify page a long email address broke in the middle of a word.

---

## 2026-12-23 — Step 17: E01 Accounts built

**Why:** E01 is the first epic; everything else needs accounts.

**What changed**
- **Services:** PostgreSQL 18, Redis 8 and Mailpit (test email inbox) in both Docker files; a `migrate` step in the production-like one; `.env.example` files. See the [Docker guide](guides/docker.md).
- **API:** sign-up as student or teacher, verification by 6-digit code or link, login, password reset, profile, email and password change, signed-in devices, admin invitations, two-step login for admins, attempt limits, emails in Arabic and English through a queue, daily deletion of accounts unverified for 30 days. Rules: [accounts and security](architecture/accounts-and-security.md).
- **Website:** start page, sign-up, verify email, login with second step, forgotten and new password, my account, admin join and admin invitations, in Arabic (right-to-left) and English. The create-next-app page is gone. Languages: [ADR 0011](decisions/0011-website-languages.md).
- **Conventions:** the error shape is fixed, and role rules are described, in the [API conventions](architecture/api-conventions.md). New form rules in [DESIGN.md](branding/DESIGN.md).

**Commands**

```powershell
npx -y npm@11 install @nestjs/authentication @nestjs/authorization @nestjs/bullmq @nestjs/config @nestjs/drizzle @nestjs/mail bullmq drizzle-orm@1.0.0-rc.6 ioredis pg zod @zxcvbn-ts/language-common -w apps/api
```

```powershell
npm run db:generate -w apps/api -- --name accounts
```

```powershell
npm run test:e2e -w apps/api
```

**Checked**
- 7 unit and 53 end-to-end tests pass against real PostgreSQL and Redis, including NestJS's own store tests with requests racing each other. Lint (in the container), types and both builds are clean.
- By hand in the browser: sign-up, code and link verification, login, password reset, email change and sign-out in Arabic at phone width and desktop; admin join, authenticator setup, recovery-code login and invitation in English at desktop width.
- The production-like stack, started from empty: migration, sign-up, emails and the first-admin command.

**Problems found and fixed**
- In Docker no email was sent: the mail package refuses unencrypted connections except to `localhost`. Mailpit is now the only exception.
- `db:migrate` and `admin:invite` rebuilt `dist` and broke a running dev API. They now build into `dist-tools`.
- Next.js keeps earlier pages alive, so one person's data could show to the next on a shared phone. Signing in, up or out now loads a fresh page.
- The guide's `down -v` after adding a package would have deleted the database. It now removes only the `node_modules` volumes.
- `npm install` with npm 10 damaged the lockfile; npm 11 is needed. `@nestjs/throttler` does not support NestJS 12, so the limits are our own.

**Not done:** no real email service or domain yet, no test on real phones or in Sudan, no bearer tokens (they come with the mobile app). Drizzle is a release candidate (1.0.0-rc.6), pinned exactly: move to 1.0 when it is out.

---

## 2026-12-23 — Step 16: Login and account security settled

**Why:** E01 Accounts is built first and needed limits, sessions, admin accounts and email decided.

**What changed**
- New [accounts, login and security design](architecture/accounts-and-security.md) and [ADR 0010](decisions/0010-login-and-account-security.md).
- **Changed from the earlier plan:** the website uses cookie sessions instead of bearer tokens, because a lost refresh reply on a weak connection can sign students out. Mobile still uses bearer tokens. Updated in [AGENTS.md](../AGENTS.md), [API conventions](architecture/api-conventions.md) and ADR 0005.
- [PRD](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md) 1.8.0: admins join by invitation; OQ-5 partly settled; new OQ-9 on students under 18. Epics PDF rebuilt from its HTML with headless Edge.

**Checked:** package features, NIST rules and email prices read on their own pages; links resolve. **Not checked:** nothing is built. The refresh-token, two-step login and recovery-code details came from an automatic summary of the NestJS page, so confirm them when coding E01.

---

## 2026-12-23 — Step 15: Screens are built in code from the design guide

**Why:** The founder decided not to design screens before development. The design guide is enough to build from.

**What changed:** new rule in [AGENTS.md](../AGENTS.md); the planned order in the [BMAD guide](guides/bmad.md) no longer has a screen design step. The draft home, lesson and sign-up screens on the design canvas are examples only, not requirements.

**Checked:** links resolve.

---

## 2026-12-23 — Step 14: PostgreSQL chosen as the database, with Drizzle

**Why:** Accounts (E01) are built first and need a database.

**What changed:** new [ADR 0009](decisions/0009-postgresql-database.md): PostgreSQL 18 through Drizzle (`@nestjs/drizzle`), with rules for money, IDs, migrations and Arabic search. The [media and performance design](architecture/media-and-performance.md) now points to it.

**Checked:** links resolve. **Not done yet:** nothing is installed. PostgreSQL goes into the Docker files when E01 starts. Open: production hosting.

---

## 2026-12-23 — Step 13: Storage made configurable: local folder in development, R2 in production

**Why:** Development should work without a Cloudflare account, using a folder on the app server.

**What changed**
- [Media and performance design](architecture/media-and-performance.md#development-and-production-storage): the `STORAGE_DRIVER` setting (`local` or `r2`), all settings, the rules, and what local storage cannot test.
- [ADR 0008](decisions/0008-media-storage-and-streaming.md) and [API conventions](architecture/api-conventions.md) updated to match.
- `apps/api/storage/` added to `.gitignore` and `.dockerignore`, so uploaded files are never committed or built into an image.

**Checked:** the `@nestjs/storage` documentation describes both drivers, named storage areas and signed links on both; upload in parts is S3 only. **Not built yet:** the settings go into `.env.example`, the Docker files and the Docker guide with the code, in E02.

---

## 2026-12-23 — Step 12: Cloudflare R2 approved; photo and ID document storage added

**Why:** The founder approved the media design and asked for photos and ID documents to be covered.

**What changed**
- [ADR 0008](decisions/0008-media-storage-and-streaming.md) is **Accepted**; the [PRD](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md) (1.7.0) marks OQ-4 as settled, with three checks left before E03.
- [Media and performance design](architecture/media-and-performance.md), new section 6: four separate buckets, public photos with hidden details removed, and private ID documents with 5-minute links, a record of every view, and automatic deletion.

**Checked:** links in the changed files resolve. **Still open:** how long to keep ID documents (proposed: 30 days after the decision). No Cloudflare account exists and nothing is built.

---

## 2026-12-23 — Step 11: Media and performance design (Winston, architect) — proposed

**Why:** Video and audio for many students is the heaviest part of Taleem, and PRD OQ-4 must be settled before E03.

**What changed**
- New [media and performance design](architecture/media-and-performance.md): uploading, conversion, streaming, speed targets, load and cost.
- New [ADR 0008](decisions/0008-media-storage-and-streaming.md), status **Proposed**. The PRD still lists OQ-4 as open until it is approved.

**Checked:** prices, limits and terms read on the providers' own pages; costs calculated by script from the assumptions in the document. **Not tested:** nothing has been built, and no service has been tried from inside Sudan.

---

## 2026-12-23 — Step 10: Logo, brand guide and sign-up designs (Sally, UX designer)

**Why:** Screens need one agreed look before they are built. See [ADR 0007](decisions/0007-brand-and-visual-direction.md).

**What changed**
- Seven logo and design options drawn; the founder chose **option 6**: an open book with the two dots of ت, in dark green and gold.
- [Brand and design guide](branding/taleem-brand-guide.pdf) (9 pages) for people, with its [HTML source](branding/taleem-brand-guide.html).
- [DESIGN.md](branding/DESIGN.md): the same rules as exact values. `_bmad/config.toml` now points `design_system` to it, so the BMAD agents follow it.
- Logo files in `docs/branding/logos/`: SVG marks and app icon, PNG logos with the name.
- Draft screens for sign-up, entering the code, wrong code, expired link, email verified, and the email itself, on the [design canvas](https://claude.ai/artifact/FVWRPunMNbNfrxwHBny4p4) (private to the founder).

**Commands:** the guide is printed from its HTML with headless Chrome (`chrome --headless --no-pdf-header-footer --print-to-pdf=<file> <page.html>`).

**Checked:** every guide page and screen viewed as a picture; text contrast calculated for the main colour pairs (all 6.3:1 or higher, gold on white marked as not allowed).

**Still open:** a check for similar logos and trademarks, a vector version of the logo with the name, English screens, and expiry times for the code and link.

---

## 2026-12-23 — Step 9: Sign-up changed to email and password (PRD review)

**Why:** The founder reviewed the v1 features and changed how accounts work: email and password, not phone number and SMS code. See [ADR 0006](decisions/0006-email-password-sign-up.md).

**What changed**
- [PRD](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md) 1.6.0: E01, CAP-1, the v1 scope, the Account noun, the outside systems and OQ-5 now describe email and password sign-up. The user verifies the email after sign-up with a 6-digit code or a link. The email provider replaces the SMS provider.
- Password reset by email added to E01, because password login needs it.
- [Epics PDF](initiative-taleem-v1/prd-taleem-v1/taleem-v1-epics.pdf) rebuilt with the new sign-up text.
- [API conventions](architecture/api-conventions.md): sign-up method added to the authentication section.
- New ADR 0006.

**Commands:** the PDF was printed from an HTML page with headless Chrome (`chrome --headless --no-pdf-header-footer --print-to-pdf=<file> <page.html>`).

**Checked:** no phone or SMS sign-up text is left outside this log and ADR 0006; links in the changed files resolve; both PDF pages checked by eye.

---

## 2026-12-21 — Step 8: PRD for Taleem v1 (John, product manager)

**Why:** The brief says why and for whom; the architect and product owner need the contract the epics build under: outcomes, rules nobody may break, shared data, and how the work splits.

**What changed**
- Created the BMAD initiative **`initiative-taleem-v1`** ([docs/initiative-taleem-v1/](initiative-taleem-v1/initiative-taleem-v1.md)) and made it active (`_bmad/custom/config.user.toml`, personal and git-ignored).
- Wrote the [PRD](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md) with John (`bmad-agent-pm`) on BMAD's **Initiative PRD** template, and an [epics PDF](initiative-taleem-v1/prd-taleem-v1/taleem-v1-epics.pdf).
- Decisions made in the session:
  - **Six epics:** E01 Accounts, E02 Teacher profiles and search, E03 Course publishing, E04 Learning, E05 Subscriptions and payments (including monthly payouts and payment support), E06 Teacher approval and moderation.
  - **Build order:** teacher side first (E01 → E02 → E03 → E06), then E05 → E04. First epic: E01.
  - **Plans:** each teacher chooses whether a subscription covers one course or all of their courses.
  - **Languages:** Arabic and English from the start.
  - **Sign-up:** phone number verified by SMS. **Teacher approval:** ID check and a sample lesson.
  - **Money:** teacher gets 70% of the full price (Taleem's 30% covers provider fees), paid monthly.
  - **Privacy:** students can opt out of being shown to teachers who see profile viewers.
  - **OKRs** judged by investors at the end of the first exam season: teachers publishing (20 / 50 / 150), paying students (500 / 2,000 / 10,000), teachers out-earning a school contract (30% / 50% / 80%), renewal (40% / 60% / 75%), lessons that play (95% / 98% / 99.5%).
  - **Never:** ad-funded free videos, selling student data, payments outside Taleem, live-class tools.
  - **Team:** one developer with AI agents; no launch date.
- 12 invariants (INV-1..12), 10 shared nouns, 3 outside systems (payment provider, media service, SMS), 4 journeys, 8 capabilities, 8 open decisions with owners.

**Checked:** BMAD spec lint: 0 findings. An independent fresh-reader review found the original build order impossible (admin epic held payouts, which need payments); fixed by moving payouts and payment support into E05 and making E06 approval and moderation. Also aligned OKR epic lists, restored basic student profiles and search by teacher/course from the brief, and added invariants for hidden unapproved teachers, fees from Taleem's share, and content ownership.

---

## 2026-12-21 — Step 7: BMAD project setup and refined product brief (Mary, analyst)

**Why:** The brief described *what* Taleem does but not *why*, *for whom*, or what success means. The next agent (John, the PM) needs that to write the PRD.

**What changed**
- Ran BMAD project setup: created `_bmad/` (shared scripts and `config.toml`). Answers: project name `Taleem`, output folder `docs/` (instead of `_bmad-output/`), no design system yet, repo topology `monorepo`. Personal state files (`*.user.toml`) are git-ignored.
- Rewrote [project-brief.md](project-brief.md) with Mary (`bmad-agent-analyst`) using BMAD's **Product Brief** template. Decisions made in the session:
  - **Market:** Sudan, aiming to become the national learning platform.
  - **First users:** Sudan Certificate students and their subject teachers; other levels and university later.
  - **Business model:** 30% platform commission on every subscription.
  - **Payments:** local Sudanese payment providers (which ones: open).
  - **Today's alternative:** teachers sell paid courses through contracts with individual schools, not free content on YouTube.
  - **Constraint:** unreliable, expensive internet, so audio and low-data playback come first; offline downloads later.
  - **Later features:** paid online exams, printed books delivery, offline practice assignments, Teacher Premium, mobile app.
  - **Success (first exam season):** 50 teachers with full courses, 2,000 paying students, teachers earning more than a school contract.
  - **Stage:** self-funded; funding later.

**Commands**
```powershell
uv run --no-cache .claude/skills/bmad/scripts/setup.py --project-root . --skill .claude/skills/bmad --root .claude/skills --module-answers <answers.toml>
```

**Checked:** brief has no open sections or placeholders; two assumptions (war impact, parents paying) and the open questions are listed for the PM.

---

## 2026-12-21 — Step 6: Documentation set and the "document every step" rule

**Why:** The project rule is that every step is documented, so anyone (person or AI agent) can see what was done, why, and how to repeat it.

**What changed**
- Root `README.md`: what Taleem is, layout, quick start with and without Docker, links.
- `docs/README.md`: index of all documentation and how to keep it current.
- `docs/dev-log.md` (this file): steps 1 to 6 written up.
- `docs/decisions/`: ADRs 0001 to 0005 (BMAD, NestJS, Next.js and monorepo, Docker, mobile-ready API).
- `docs/architecture/api-conventions.md`: rules every endpoint follows for web and mobile clients.
- `docs/guides/docker.md` and `docs/guides/bmad.md`.
- `docs/project-brief.md`: added the future mobile app, Docker, and mobile open questions.
- Root `AGENTS.md` (read by AI agents; `CLAUDE.md` points to it) with the required documentation rule and project rules. `apps/api/AGENTS.md` updated for the new API structure.

**Checked:** all links between docs resolve to existing files.

---

## 2026-12-21 — Step 5: Make the API ready for web and mobile clients

**Why:** A mobile app is planned. Installed mobile apps can't be force-updated, so the API must be versioned and fully described by a contract from day one. See [ADR 0005](decisions/0005-api-ready-for-mobile-clients.md).

**What changed**
- New `apps/api/src/setup-app.ts`, used by `main.ts` and by the e2e tests:
  - All routes under `/api/v{n}/...` (URI versioning, default version `1`).
  - `/health` stays at the root, unversioned, for Docker and load balancers.
  - CORS allowed origins come from the `CORS_ORIGINS` environment variable.
  - OpenAPI (Swagger) docs: UI at `/api/docs`, JSON contract at `/api/docs-json`, with Bearer-token auth declared.
  - Graceful shutdown hooks enabled.
- Replaced the sample "Hello World" controller and service with `src/health/health.controller.ts`.
- The API listens on port **4000** (Next.js keeps 3000) and on `0.0.0.0` so it works inside a container.
- Added `apps/api/.env.example`.
- Rewrote `test/app.e2e-spec.ts` to check the health route, the OpenAPI contract and CORS. Added `src/health/health.controller.spec.ts`.

**Commands**
```powershell
npm install @nestjs/swagger -w apps/api
```

**Checked:** build passes, unit test (1) and e2e tests (3) pass, lint clean. In Docker: `/health` returns `{"status":"ok"}`, `/api/docs` returns 200, `/api/docs-json` returns the contract, `/` returns 404 as expected.

**Known issue:** `npm run lint` in `apps/api` can't run on this Windows machine because an Application Control policy blocks oxlint's native binary. Run lint inside the dev container instead (see [Docker guide](guides/docker.md#running-tools-inside-the-containers)).

---

## 2026-12-21 — Step 4: Docker setup

**Why:** Same environment on every machine and in production. See [ADR 0004](decisions/0004-docker-for-dev-and-prod.md).

**What changed**
- `apps/api/Dockerfile` and `apps/web/Dockerfile`: multi-stage builds from the repo root, with a `dev` target (hot reload) and a `runtime` target (small production image running as the non-root `node` user).
- `apps/web/next.config.ts`: `output: "standalone"` so the web image carries only what the server needs; optional file-watch polling, switched on only by `WATCH_POLL_INTERVAL_MS`.
- `docker-compose.yml`: production-like stack. The API has a health check; web waits until the API is healthy.
- `docker-compose.dev.yml`: dev stack that mounts the source code into the containers and polls for file changes (needed on Windows).
- `.dockerignore`.

**Commands**
```powershell
docker compose build
docker compose up -d
docker compose -f docker-compose.dev.yml up -d --build
```

**Problems found and fixed while testing**
- API dev container crashed with `EBUSY: rmdir '/repo/apps/api/dist'`: `dist` was mounted as a separate volume, which Nest can't delete. Removed that volume.
- Edits on Windows didn't reload inside containers. API: set `TSC_WATCHFILE` / `TSC_WATCHDIRECTORY` to polling. Web (Turbopack): set `watchOptions.pollIntervalMs` through `WATCH_POLL_INTERVAL_MS`.

**Checked:** both stacks start; API and web answer; editing a file on the host reloads both apps in the dev stack; the API container reports `healthy`. Image sizes: api ≈ 270 MB, web ≈ 290 MB.

---

## 2026-12-21 — Step 3: Removed NestJS Observe telemetry

**Why:** The NestJS CLI added `@nestjs/observe`, a third-party hosted monitoring service, without being asked. We don't want an external service wired in before we choose one.

**What changed:** removed the module from `app.module.ts` and `main.ts`, uninstalled the package, removed its sections from `apps/api/AGENTS.md` and `apps/api/README.md`. Also stopped tracking `*.tsbuildinfo` build cache files in git.

**Commands**
```powershell
npm uninstall @nestjs/observe -w apps/api
```

**Checked:** API builds, tests pass.

---

## 2026-12-21 — Step 2: Scaffolded backend and frontend

**Why:** Chosen stack: NestJS backend, Next.js frontend, in one repository. See [ADR 0002](decisions/0002-nestjs-backend.md), [ADR 0003](decisions/0003-nextjs-frontend-and-monorepo.md).

**What changed**
- `apps/api`: NestJS 12 (ESM, strict TypeScript, Vitest, oxlint).
- `apps/web`: Next.js 16 (App Router, TypeScript, Tailwind CSS 4, ESLint, `src/` folder).
- Root `package.json` with npm workspaces (`apps/*`) and scripts `dev:api`, `dev:web`, `build`. One root `package-lock.json`.
- Root `.gitignore`. Git repository on branch `main`.
- `docs/project-brief.md` with the product idea.

**Commands**
```powershell
npx @nestjs/cli@latest new api --directory apps/api --package-manager npm --skip-git --strict
npx create-next-app@latest apps/web --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --disable-git --yes
npm install
git init -b main
```

**Checked:** both apps build.

---

## 2026-12-21 — Step 1: Installed the BMAD Method

**Why:** We plan and build with BMAD's AI agents (analyst, PM, architect, UX, product owner, developer). See [ADR 0001](decisions/0001-bmad-method.md) and the [BMAD guide](guides/bmad.md).

**What changed:** BMAD Method 7.2.1 (Core Tools + Method module) installed for Claude Code as skills in `.claude/skills/` (`bmad-*`); `skills-lock.json` records the installed skills.

**Commands**
```powershell
npx bmad-method@latest install --directory . --modules method --tools claude-code --yes --no-telemetry --copy
```

**Checked:** installer reported success; BMAD skills are available in Claude Code.
