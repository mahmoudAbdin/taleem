---
name: Taleem
description: Green and gold design system for Taleem, an Arabic-first course marketplace for Sudan.
version: 2
colors:
  primary: '#0D3B2E'
  accent: '#F6C02D'
  accent-on-light: '#D79A00'
  ink: '#0B241D'
  muted: '#466056'
  background: '#F2F6F2'
  surface: '#FFFFFF'
  surface-soft: '#DCE8E0'
  line: '#DFE8E2'
  on-primary: '#FFFFFF'
  error: '#B3261E'
  error-soft: '#FBEAE8'
  pine: '#1C5A47'
  leaf: '#2B7A61'
  scenery-gold-shade: '#C98F00'
typography:
  display: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 68px, fontWeight: 700, lineHeight: 1.3 }
  heading: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 32px, fontWeight: 700, lineHeight: 1.4 }
  title: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 22px, fontWeight: 700, lineHeight: 1.4 }
  body: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 17px, fontWeight: 400, lineHeight: 1.7 }
  label: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 16px, fontWeight: 700, lineHeight: 1.5 }
  small: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 14px, fontWeight: 400, lineHeight: 1.6 }
rounded:
  sm: 6px
  md: 10px
  lg: 16px
shadow:
  raised: '0 16px 40px rgba(11, 36, 29, 0.18)'
spacing: { '1': 4px, '2': 8px, '3': 12px, '4': 16px, '5': 24px, '6': 32px, '7': 48px, '8': 64px }
---

# Taleem design guide

Version 2, chosen by the founder on 2026-12-23 ([ADR 0019](../decisions/0019-design-system-v2.md)). The brand (logo, green and gold, pyramids, IBM Plex Sans Arabic) comes from [ADR 0007](../decisions/0007-brand-and-visual-direction.md) and the [brand guide](taleem-brand-guide.pdf).

**How to use this guide:** build every screen from the parts in [§4 Components](#4-components) and the ways of working in [§5 Patterns](#5-patterns). [§6 Screens](#6-screens) says which ones each screen uses. Before a screen is done, it passes [§8 Checklist](#8-checklist). If something you need is missing, add it here in the same commit. Components live in `apps/web/src/components/ui.tsx` unless this guide names another file.

Contents: [1 Principles](#1-principles) · [2 Foundations](#2-foundations) · [3 Layout](#3-layout) · [4 Components](#4-components) · [5 Patterns](#5-patterns) · [6 Screens](#6-screens) · [7 Words](#7-words) · [8 Checklist](#8-checklist) · [9 Brand and start page](#9-brand-and-start-page)

---

## 1. Principles

1. **One look, one way.** The same task works the same way on every screen: creating always starts from a button at the top, details always open in a modal, deleting always asks in a modal.
2. **Show the thing first.** A screen opens on what the person has (their courses, lessons, teachers to review). Forms never sit open on a screen; they open when asked for.
3. **One main action per area.** One dark green button per page head, card or modal. Everything else is a secondary or ghost button.
4. **Always know where you are.** Signed-in areas have a navigation with the current place marked, and every inner screen has a trail back.
5. **Calm and clear.** White cards on the light green background, thin lines, plenty of space, short words. No decoration inside working screens.
6. **Arabic and phones first.** Designed right-to-left at 375px, then English and desktop. Every screen fits a 375px phone without sideways scrolling.
7. **Cheap on data.** Inline drawings, no photos where a drawing will do, two font weights, no animation libraries.

---

## 2. Foundations

### Colour

| Token | Use |
|---|---|
| `primary` | Main buttons, links, the marked navigation item, headings on light backgrounds, the dark top of public pages. |
| `accent` | The main button on dark green, and highlights on dark green. **Never** text on a light background. |
| `ink` | Body text. `ink` at 60% dims the page behind a modal. |
| `muted` | Secondary text, hints, drawings that are not actions. |
| `background` | The page behind cards. |
| `surface` | Cards, modals, inputs, the side navigation. |
| `surface-soft` | Hover and marked states, placeholders, neutral badges, progress tracks. |
| `line` | Borders of cards, rows, inputs and dividers (1px). |
| `leaf` | Success: "published", "approved", finished, progress fills. White text on it. |
| `pine` | Hover of `leaf` blocks and of dark buttons on green areas. |
| `error`, `error-soft` | Errors and danger buttons. An error always has a written message; never colour alone. |
| `accent-on-light`, `scenery-gold-shade` | Only the logo dot on light backgrounds and the shaded pyramid side. |

### Type

IBM Plex Sans Arabic for Arabic and English, weights 400 and 700 only.

| Style | Size | Use |
|---|---|---|
| `display` | 68px (about 40px on phones) | Start page only. |
| `heading` | 32px (26px on phones) | The page title, once per page. |
| `title` | 22px | Card, section and modal titles. |
| `body` | 17px | Text. Lines at most about 65 characters. |
| `label` | 16px bold | Buttons, field labels, names in lists. |
| `small` | 14px | Meta lines, hints, badges. Nothing smaller. |

### Space, corners and depth

- **Space** comes from the 4px scale. Inside a card: 20px (16px on phones). Between cards: 24px. Between the page head and the content: 24px.
- **Corners:** `sm` 6px for badges and small squares, `md` 10px for buttons, inputs and rows, `lg` 16px for cards, modals and pictures in cards.
- **Depth:** flat. Cards are white with a 1px `line` border, no shadow. Only things that float above the page get the `raised` shadow: modals, toasts, and a row while it is dragged.

### Drawings (icons)

24px line drawings with 1.75px lines (`Icon` in `components/icons.tsx`), 20px inside buttons and badges, in the text colour or `primary`; gold only on dark green. A drawing that is the only content of a button has a written name for screen readers. Drawings that point a direction (forward, back) are mirrored in Arabic; nothing else is.

### Motion

- Short and useful: modals rise 24px and fade in over 0.2s, toasts slide in over 0.2s, a dragged row follows the finger, hover changes take 0.15s.
- CSS only (`apps/web/src/app/globals.css`). With "reduce motion" on, things just appear.
- The start page has its own welcoming motion (§9).

### Focus

A 3px outline, `primary` on light backgrounds and `accent` on dark green, 2px away from the element. Never removed.

---

## 3. Layout

### Width

Content fills the screen up to **1160px**, centred, with 20px side margins on phones and 24px from 1024px (`pageWidth`). Forms inside wide screens are at most 640px; running text at most about 65 characters a line.

### Two kinds of screens

| | Public screens | Signed-in screens (account and admin) |
|---|---|---|
| Who | Everybody: start page, search, a course, a teacher | A signed-in person working on their own things |
| Top | Top bar, then a dark green area with the title and scenery | Top bar only |
| Navigation | Top bar links | **App shell**: side navigation on wide screens, a row of tabs on phones |
| Body | Content on the light background | Page head, then cards |

### Top bar

Dark green, 64px, sticky. Logo at the reading start; at the end: Teachers, Courses, then **"My account" for signed-in people or "Log in" for others** (asked in the browser, since pages are cached; the link keeps its place unseen until the answer), then the other language. Inside the app shell (`/account`, `/admin`) the "My account" button is left out, since the shell already leads around. Entry pages (sign up, log in, verify, new password) have no top bar.

### App shell (signed-in screens)

`AppShell` in `components/shell.tsx` wraps every account and admin screen.

- **From 1024px:** a 248px white side navigation at the reading start (right in Arabic), sticky under the top bar. At its top the person's initial, name and role; then the items; "Log out" at the bottom.
- **Below 1024px:** the same items as a row of tabs under the top bar that scrolls sideways, the marked one scrolled into view. Log out is in Settings.
- **Items:** a drawing and a word each. The current item has a `surface-soft` fill, bold `primary` text and a 3px `primary` bar at its reading start. A screen reached from an item keeps that item marked: an admin course (reached from a teacher) marks Teachers.

| Role | Items |
|---|---|
| Teacher | Home · My courses · My teacher page · Settings |
| Student | Home · My learning · Find a teacher · Settings |
| Admin | Home · Teachers · Subjects · Settings |

### Page head

`PageHead` opens every signed-in screen, in this order:

1. **Trail** (inner screens only): "My courses / Mechanics", `small`, the earlier parts are links.
2. **Title** (`heading`) with a **badge** beside it when the thing has a state, and a **meta line** under it (`muted`): a count, a subject, a date.
3. **Actions** at the reading end of the title row: at most one primary and two secondary buttons. On phones they wrap under the title.

### Cards and columns

- Content sits in **cards** (`Card`): white, 1px `line` border, `lg` corners, 20px padding, an optional head with a `title` and actions at its end.
- Wide screens may use a **main column and a 360px side column** (summary, publishing, counts). On phones the side column comes after the main one.

---

## 4. Components

### Buttons (`Button`, `ButtonLink`)

| Look | When | Looks like |
|---|---|---|
| `primary` | The one main action of an area | `primary` fill, white text |
| `secondary` | Other actions | white, 1px `line` border, `primary` text; hover `surface-soft` |
| `ghost` | Small actions inside rows and cards ("Change", "Manage") | no border, `primary` text; hover `surface-soft` |
| `danger` | Deleting, in a confirm modal | `error` fill, white text |
| `dangerGhost` | The way to delete inside a view or edit modal | no border, `error` text; hover `error-soft` |
| `onDark`, `onDarkSecondary` | On dark green areas | gold fill and `ink` text; white border and text |

- 48px high; `size="sm"` 40px only inside rows. `md` corners, bold `label` text. A drawing may lead the words ("+ New course").
- Disabled: 50% opacity. Busy: the words say what is happening ("Uploading…") and the button is disabled.
- Icon-only buttons (`IconButton`): 44px square, ghost look, with a written name.

### Badge (`Badge`)

A state in one or two words: `small` bold text, `sm` corners.

| Tone | Use | Examples |
|---|---|---|
| `success` | Live, approved, finished | Published, Approved |
| `neutral` | The person's own work in progress | Draft, Unpublished |
| `waiting` | Waiting for someone or something else | Under review, Preparing, Uploading |
| `danger` | Needs action or was taken down | Removed by Taleem, Failed, Needs changes |
| `free` | A free lesson | Free |

Badges on pictures always have a solid background so they stay readable.

### Card (`Card`)

See §3. A card that is a link has the whole card clickable, its border turns `primary` on hover, and its title is underlined.

### Lists of things

- **Grid of cards** for things with pictures (courses): 3 columns from 1024px, 2 from 640px, 1 on phones. Picture 16:9 on top with its badge in the corner at the reading start; under it the name and a meta line.
- **List of rows** inside a card for things without pictures or when order matters (lessons, teachers to review, devices): at least 64px, a `line` divider between rows; the leading part (drag handle, number, drawing or small picture), the name and a meta line, badges, and a forward drawing at the end when the row opens something.
- **Clickable rows** open their thing in a modal (§5 View) or go to its screen. The whole row is the target; hover `background`.
- **Grid or list switch** (`ViewSwitch`) when a person has many things with pictures; the browser remembers the choice.
- **Filters** (`Filters`) above a list: buttons with counts ("All (5)", "Published (2)"); the picked one filled `primary`. Shown only when there are two kinds or more.

### Modal (`Modal`)

The browser's own dialog: the keyboard stays inside, Escape and a press outside close it, focus returns to the button that opened it.

- Sizes: `sm` 480px (confirm), `md` 560px (forms, details; the default), `lg` 840px (long editors, on the light background so their cards show).
- A head line with the title and a close button; the body; an optional **foot** (`ModalFoot`) with the actions, primary at the reading end, danger ghost at the reading start.
- On phones: a sheet from the bottom, full width, with rounded top corners.
- Its content exists only while open, so every opening starts fresh.

### Confirm (`ConfirmModal`)

For anything that cannot be undone. A `sm` modal: the question as the title ("Delete this lesson?"), one sentence on what happens, then "Cancel" (secondary) and the action (danger, named by what it does: "Delete lesson"). Never the browser's `confirm()`.

### Toast (`useToast`, `Toaster`)

A short message after something worked ("Saved", "Lesson deleted"): `ink` background, white text, `lg` corners, raised shadow, a check drawing; bottom centre, above everything; it goes after 4 seconds and screen readers read it. Errors are never toasts: they stay next to what failed.

### Notice (`Notice`)

A message that stays: a soft block with a 4px bar at the reading start. `info`: `surface-soft` with a `primary` bar. `error`: `error-soft` with an `error` bar and text. `success`: `surface-soft` with a `leaf` bar. It may end with one button.

### Empty state (`EmptyState`)

When there is nothing yet: centred in its card, a 64px soft square with a drawing, a `title` ("Start your first course"), one sentence, and the button that makes the first one.

### Loading (`Skeleton`)

`surface-soft` blocks in the shape of what is coming, softly pulsing (still with reduce motion). Used for first loads of lists and cards. A busy button says so in its words.

### Forms

- `Field`, `TextArea`, `Select`, `Choice`, `CodeField`. Label above, hint under, error under with an alert drawing in bold `error`.
- Inputs 52px high, `md` corners, 1px `muted` border, `primary` border on focus.
- Email, password and code fields are typed left to right, also in Arabic. Password fields have a Show/Hide button inside.
- On sending, every wrong field is marked and the first gets the cursor.
- Inside a modal the form's main button fills the width at the bottom of the form.
- **Choosing a file** (`FilePicker`): our own drop area in the page's language — a dashed border, a drawing, "Choose a file or drop it here", the allowed types and size under it; after picking, the file's name and size with "Change". Never the browser's own button.

### Progress (`ProgressBar`)

8px high, `surface-soft` track, `leaf` fill, `sm` corners; the words (percentage, size, time left) next to it. Upload progress shows inside the row of what is uploading.

### Sortable list (`SortableList`)

For lists whose order matters (lessons, subjects). Each row starts with a **drag handle** (six dots, 44px target, `muted`, grab cursor). Pressing and moving the handle lifts the row (raised shadow) and the others make room; letting go saves the order at once. With the keyboard: focus the handle, then the up and down arrows move the row, and the new place is read out. No up and down buttons.

### Setting row (`SettingRow`)

A line in a settings card: the name (`small`, `muted`) and its value at the reading start; a ghost button ("Change", "Manage") at the end that opens a modal.

### Audio player (`AudioControls`)

A `surface-soft` block with `radius-lg` and 16px padding, made of four rows:

1. **Sound bars:** 64px of 4px bars with 3px gaps, rising up and down from a middle line with the lesson's sound. The voice's loud parts are in the middle. Bars already played are `primary`; the rest are at 35%. Paused, they settle to small dots.
   - The bars follow the real sound where the page plays the lesson through hls.js. Elsewhere (iPhones) they move by themselves.
   - With reduce motion they stand still.
2. **Position bar:** a 6px track, `primary` up to the place, lighter up to what is loaded. Below it, the time played and the length.
3. **Buttons, centred:** back 10 seconds, a 64px round `primary` play/pause, forward 10 seconds.
4. **Settings:**
   - At the start, the speed (0.75× to 2×).
   - At the end, mute and a volume bar. They are hidden where the phone keeps volume to its own buttons.

Time runs left to right in both languages, as on every player, so the block is `dir="ltr"`.

Keys inside the block: Space or K plays and pauses, M mutes, ← and → skip 10 seconds, ↑ and ↓ change the volume.

### Steps (`Steps`)

A numbered list of what is left (the teacher's way to approval): a progress bar with "3 of 7 done", done steps with a `leaf` check and `muted` text, the next step bold with its one button, later steps plain.

### Small parts

- **Teacher photo:** a square with `sm` corners: 40px in navigation, 72px in lists, 144px on the teacher's page. Without a photo: the first letter on gold.
- **Course picture:** 16:9, `lg` corners in cards. Without a picture: the subject's drawing in green on `surface-soft`.
- **Player** (`components/player.tsx`): for **sound** (every lesson starts as sound, to save data), the audio player below; for **video**, the browser's own video bar, then back and forward 10 seconds and the speed. Both offer sound or video with its data per hour. Keeps its height while loading.

---

## 5. Patterns

| Task | How it works everywhere |
|---|---|
| **Create** | A primary button with a plus drawing in the page head or card head ("+ New course", "+ Add lesson") opens a form modal. Saving closes it, shows a toast, and puts the new thing in the list (or opens its screen when it has one). |
| **View** | Clicking a row or card opens the thing in a modal: what it is (the player for lessons), its state, and actions in the foot — "Edit" (secondary) and the danger ghost "Delete". Things with many parts (a course) open their own screen instead. |
| **Edit** | "Edit" switches the same modal to a form ("Back" returns to the view); saving returns to the view with a toast. A screen's own settings (a course's details) open from a secondary "Details" button in the page head. |
| **Delete** | "Delete" opens a confirm modal (§4). After deleting, a toast. |
| **Reorder** | A sortable list with drag handles at the start of each row (§4). Saved at once; a failure puts the old order back with an error notice. |
| **Filter and switch view** | One bar above the list: filters at the reading start, the grid/list switch at the end. |
| **Upload** | Start from a form modal with the file picker; the modal closes when the upload starts; progress shows in the row; the person keeps working. |
| **Next step** | A steps card at the top of a home screen says what to do now, with its button. |
| **Errors** | Next to what failed, as an error notice, with "Try again" when trying again can help. A screen that fails to load shows the notice in place of its content. |
| **Empty** | An empty state with the create button. |
| **Waiting for the server** | Skeletons on first load; a busy button while sending; the old content stays while it reloads. |

---

## 6. Screens

What each screen is made of. Anything not listed follows §3–§5.

### Public

| Screen | Made of |
|---|---|
| Start page (`/`) | §9. |
| Search courses / teachers | Dark green top with title, search field and subject filter (one row of subject blocks with drawings, swipe on phones; the picked one dark green); results as a grid of cards; "More". |
| A course (`/courses/:id`) | Dark green top with picture, title, teacher, subject and counts; lessons as rows (drawing, number, title, kind and length, "Free" badge); a free lesson opens its player in a modal; "stopped at 12:30" or a check with "Finished" for students. Admins also see "Remove" actions. |
| A teacher (`/teachers/:id`) | Dark green top with the 144px photo, name, subjects, experience and school; the bio in a card; their courses as a grid of cards. |
| Not found (any unknown address) | Under the top bar, a centred card with a drawing, the title and one sentence in both languages, and a primary button home. Every address no page answers comes here, never the framework's own page. |

### Entry

Sign up, log in, verify email, forgot and new password: no top bar; from 1024px the screen is split in two — the form (at most 480px) with the logo above it and the language link opposite, and a dark green half with a short promise and the scenery. Phones: the form full width and a strip of scenery at the bottom. "I want to learn / teach" is a choice of two large blocks with drawings.

### Teacher

| Screen | Made of |
|---|---|
| Home (`/account`) | Page head "Hello, name" with the page state badge, actions "+ New course" (primary, modal) and "Edit my page" (secondary, opens the teacher page editor in a `lg` modal). Main column: the email-not-verified notice when needed, **Steps** to approval (or "Your page is live"), then "My courses" with the first six as cards and "All my courses". |
| My courses (`/account/courses`) | Page head with the count and "+ New course" (modal: title and subject; then the course screen opens). Filters and grid/list switch; course cards or rows; empty state. |
| A course (`/account/courses/:id`) | Trail "My courses / title". Page head: title, state badge, meta (subject · lessons); actions "Details" (secondary, `md` modal with title, subject, description, picture, and "Delete course" at the bottom), "View as student" (when live) and "Publish" or "Unpublish". A notice under the head when it waits for teacher approval or was removed. Main column: the **Lessons card** — head "Lessons" with the count and "+ Add lesson" (modal: file picker, title, free switch); a sortable list of lesson rows (handle, number, sound or video drawing, title, meta "Video · 12:30", badges Free / Preparing / Failed / Removed, upload progress in the row). A row opens the **lesson modal**: the player when ready (or its state and what to do — continue the upload, choose another file), and in the foot "Delete" (danger ghost) and "Edit" (title and free). Side column: **Summary card** (picture, subject, three lines of description, "Edit details") and **Publish card** (what is missing as a checklist, or "Ready to publish"). |
| My teacher page (`/account/teacher-page`) | The editor also used in the home modal: a state notice, then cards — Photo, About you, Proof of identity, Sample lesson, Send for review. |
| Settings (`/account/settings`) | Cards: Profile (name; students also the visits switch) and Sign-in and security (setting rows: email, password, signed-in devices — each opens a modal); then "Log out". Emails follow the language the person uses Taleem in. |

### Student

| Screen | Made of |
|---|---|
| Home (`/account`) | Page head "Hello, name"; "Continue learning" with the courses started (progress cards); an empty state pointing to "Find a teacher". |
| My learning (`/account/learning`) | Course cards with picture, title, teacher, a progress bar with "finished lessons: 1 of 2", and "Continue". |
| Settings | As for teachers. |

### Admin

| Screen | Made of |
|---|---|
| Home (`/admin`) | Page head; cards with links to waiting teachers and subjects; admin invitations as rows with "+ Invite admin" (modal); the two-step login steps when not set up yet. |
| Teachers (`/admin/teachers`) | Filters by state; rows with photo, name, subjects, sent date and badge; a row opens the review screen. |
| Review a teacher (`/admin/teachers/:id`) | Trail; page head with the badge and actions "Reject" (secondary, modal with a reason) and "Approve" (primary, confirm modal). Cards: profile, proof of identity (opens in a new tab), sample lesson (player), their courses. |
| A course (`/admin/courses/:id`) | Trail; page head with the badge and "Remove course" or "Restore" (modal with a reason); lesson rows that open a lesson modal with the player and "Remove lesson" or "Restore". |
| Subjects (`/admin/subjects`) | Page head with "+ New subject" (modal); a sortable list of rows (handle, drawing, names in both languages); a row opens its edit modal with "Hide" or "Show". |

---

## 7. Words

- Short and plain, the way a teacher talks. Buttons say what they do ("Add lesson", "Delete lesson"), never "OK" or "Submit".
- The same thing has the same name everywhere (course, lesson, teacher page, the Taleem team).
- Arabic first; Arabic digits in Arabic (`ar-SD`). Counts are written to read well with any number ("عدد الدروس: 3").
- No invented numbers, prices or reviews; sample data is marked as an example.

---

## 8. Checklist

A screen is done when:

- [ ] It uses the shell or the public layout, the page head, cards and the components above; no one-off styles for things this guide has.
- [ ] Creating starts from a head button; viewing and editing open modals; deleting confirms in a modal; reordering drags.
- [ ] One primary button per area.
- [ ] Empty, loading and error states exist.
- [ ] It fits 375px with no sideways scrolling, and works at 1440px.
- [ ] Arabic right-to-left and English left-to-right both read correctly; directional drawings are mirrored.
- [ ] Every action works with the keyboard; focus is visible; icon-only buttons have names; modals return focus.
- [ ] Colour is never the only sign of a state.
- [ ] Words follow §7, in both languages.

---

## 9. Brand and start page

- **Logo:** never recoloured, stretched, mirrored or animated; clear space of at least one dot's width.
- **Scenery:** pyramids and sun along the bottom edge of dark green areas; never mirrored, never behind text.
- **Start page:** areas in dark green, white and light green; feature blocks of different sizes in white, gold and greens; it speaks about learning and teachers. At the top a phone rises in front of the sun and plays a lesson, with subject tiles floating around it; drawings further down move only while on screen. Move whole elements (`transform`, `opacity`); repeating movement is slow and small; with reduce motion or without scroll timelines everything is shown finished.
- **Do:** inline SVG and flat shapes; mobile data is expensive.
- **Don't:** photos where a drawing or initials will do.
