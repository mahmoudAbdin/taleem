---
name: Taleem
description: Green and gold design system for Taleem, an Arabic-first course marketplace for Sudan.
colors:
  primary: '#0D3B2E'
  accent: '#F6C02D'
  accent-on-light: '#D79A00'
  ink: '#0B241D'
  muted: '#466056'
  background: '#F2F6F2'
  surface: '#FFFFFF'
  surface-soft: '#DCE8E0'
  on-primary: '#FFFFFF'
  error: '#B3261E'
  pine: '#1C5A47'
  leaf: '#2B7A61'
  scenery-gold-shade: '#C98F00'
typography:
  display: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 68px, fontWeight: 700, lineHeight: 1.3 }
  heading: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 32px, fontWeight: 700, lineHeight: 1.4 }
  title: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 22px, fontWeight: 700, lineHeight: 1.4 }
  body: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 17px, fontWeight: 400, lineHeight: 1.7 }
  label: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 16px, fontWeight: 600, lineHeight: 1.5 }
  small: { fontFamily: 'IBM Plex Sans Arabic', fontSize: 14px, fontWeight: 400, lineHeight: 1.6 }
rounded:
  sm: 4px
  DEFAULT: 8px
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
  '7': 48px
components:
  button-primary: { background: '{colors.primary}', color: '{colors.on-primary}', radius: '{rounded.DEFAULT}', minHeight: 48px }
  button-on-dark: { background: '{colors.accent}', color: '{colors.ink}', radius: '{rounded.DEFAULT}', minHeight: 48px }
  input: { background: '{colors.surface}', border: '{colors.muted}', radius: '{rounded.DEFAULT}', minHeight: 52px }
  input-error: { border: '{colors.error}', message: '{colors.error}' }
---

# Taleem design

Chosen by the founder on 2026-12-23 ([ADR 0007](../decisions/0007-brand-and-visual-direction.md)). Starting rules taken from the approved drafts; extend them as real screens are built.

## Brand & Style

Bold, calm and clearly Sudanese. The logo is an open book with the two dots of **ت**, the first letter of تعليم, above it. Meroe's flat-topped pyramids are the brand's scenery.

The visual guide for people is [taleem-brand-guide.pdf](taleem-brand-guide.pdf), printed from [taleem-brand-guide.html](taleem-brand-guide.html).

Logo files are in [logos/](logos/):

| File | Use |
|---|---|
| `taleem-mark.svg` | Book mark on white or light backgrounds |
| `taleem-mark-on-dark.svg` | Book mark on dark green |
| `taleem-mark-mono.svg` | One-colour printing |
| `taleem-app-icon.svg`, `taleem-app-icon-512.png` | App icon and favicon |
| `taleem-logo-ar.png`, `taleem-logo-en.png` | Mark with name, light backgrounds |
| `taleem-logo-ar-on-dark.png`, `taleem-logo-en-on-dark.png` | Mark with name, dark green |

## Colors

- `{colors.primary}`: headers, buttons on light backgrounds, the logo.
- `{colors.accent}`: main button and highlights on dark green. Never text on a light background: too little contrast.
- `{colors.accent-on-light}`: only the gold dot of the logo on light backgrounds.
- `{colors.error}`: errors, always with a written message, never colour alone.
- `{colors.pine}`, `{colors.leaf}`: the green pyramids, and blocks with white text.
- `{colors.accent}` may fill a large block on a light background, with `ink` text.
- `scenery-gold-shade`: only the shaded side of the gold pyramid.

## Typography

IBM Plex Sans Arabic for Arabic and English, in two weights only (400 and 700), because each weight is data the student pays for. Display text drops to about 40px on phones. Section headings on the start page are 44px on wide screens. No text below 14px.

## Layout & Spacing

Arabic is right-to-left and designed first; English mirrors it.

- **Every page uses the full screen** (changed by the founder on 2026-12-23): page content fills the width up to 1160px, centred, with 20px side margins on phones and 24px from 1024px (`pageWidth` in `apps/web/src/components/ui.tsx`). No page is a narrow column on a wide screen.
- **Responsive, phone first:** every screen fits a 375px phone without sideways scrolling. Several columns on wide screens become one column on phones, in reading order: the main work first, settings after.
- **Readable inside wide pages:** forms are at most 640px wide, and running text at most about 65 characters a line, so fields and paragraphs don't stretch across the screen.
- Coloured areas (dark green tops, scenery) run edge to edge; their content uses the same 1160px width.

## Elevation & Depth

Flat. Separate areas with colour and thin lines, not shadows.

## Shapes

8px corners on buttons and inputs. 4px or square corners on small blocks such as lesson numbers and initials.

## Components

- **Buttons:** one main button per area, at least 48px high.
- **Inputs:** visible label above the field; the error message sits under the field.
- **Email, password and code fields:** typed left-to-right, also in Arabic.
- **Field errors:** all missing or wrong fields are marked when the form is sent, and the first one gets the cursor.
- **Password fields:** an eye button inside the field, named Show or Hide for screen readers.
- **Error under a field:** an alert drawing and bold red text.
- **Messages:** a flat block with a 4px bar at the reading start: green on `surface-soft` for information, red on white for errors.
- **Choice between two options:** two large tappable blocks; the picked one has a thicker green border, `surface-soft` background and bold text. Student or teacher also has a line drawing and one line of explanation.
- **Entry pages** (sign up, log in, verify, new password): no top bar, and the screen is split in two. The logo stands above the form on white, with the language link opposite, the form at most 480px wide in its half. From 1024px a dark green half stands beside it with a short promise and the scenery; phones show the form full width and a strip of scenery at the bottom.
- **Account and admin pages:** the full page width, with forms and lists in white blocks. Wide screens may use columns; phones get one column.
- **Easy to follow (the founder, 2026-12-23):** a person always sees where they are, what they have, and the one next thing to do. Lists come first on a page; creating or changing something does not push them down.
- **Page title row:** a small trail back ("My account / My courses"), then the title with a short count under it, and the page's main action (for example "+ New course") at the reading end of the same row: on the left in Arabic, on the right in English. On phones the button wraps under the title.
- **Modals for short tasks:** creating something with a few fields (a new course) or changing one setting (email, password) opens a modal over the page instead of a new page or a form inside the page. Anything long, with uploads or many parts (a course's lessons, the teacher page) stays a page. A modal is the browser's own dialog (`Modal` in `ui.tsx`): a white block at most 560px wide in the middle of the screen with the title and a close button on a top line, over the page dimmed with `ink` at 60%; on phones a sheet from the bottom, full width. It closes with the close button, Escape or a press outside, and the keyboard returns to the button that opened it. Each opening starts with an empty form; after creating, the person goes to what they made.
- **Lists of the person's own things** (courses): a grid of cards (three columns on wide screens, two on tablets, one on phones) or a list of rows, chosen with a two-button switch (grid and list drawings, the words hidden on phones); the browser remembers the choice. Above them, state filters ("All (3)", "Published (1)", "Draft (2)") as buttons; the picked one is dark green. Filters only appear when there are two states or more. With nothing yet, a centred white block with a drawing, a title ("Start your first course"), one sentence and the main button.
- **State labels:** small, bold, 4px corners: green with white text for live, soft green for the person's own drafts, grey text for hidden, red outline for removed by Taleem. On a picture the soft labels turn white so they stand out.
- **Account settings stay short:** the profile has only the name (students also the "teachers know I visited" switch); emails follow the language the person uses Taleem in, so there is no language choice. "Sign-in and security" has three lines, each with its value and a quiet button that opens a modal: email ("Change"), password ("Change") and signed-in devices ("Manage", with the device list and sign-out buttons inside the modal).
- **Editing the teacher page from My account:** "Edit my page" (top, the "page is live" block, and the steps done on the teacher page) opens the whole editor in a wide modal (840px, light background so its white blocks show). Closing it refreshes the steps and the page state. The page `/account/teacher-page` stays for direct links.
- **Top bar:** "My account" for signed-in people, "Log in" for others, on every page including the start page. Pages are cached for everybody, so the browser asks who is signed in; until the answer comes the link keeps its place but is not shown.
- **My account:** a dark green top across the page with the person's name, role and email (for teachers also the photo, the state of their page, "New course" in gold and their page link). Below, from 1024px, two columns: the person's work on the wide side and account settings in a 400px column; on phones the work comes first.
- **Teacher's way to students:** a white block listing each step to approval (email, page, a lesson, ID, sample, sending, approval) with a green progress bar and "3 of 7 done" in words. Done steps show a green check, the next step is bold with one "Do it now" button. Once approved, it becomes one line: "Your page is live".
- **Courses on the teacher's home:** up to six course blocks in a grid (three columns on wide screens, two on tablets, one on phones), each with picture, title, subject, lessons and a state label: green "published", soft green "draft", red outline "removed".
- **Teacher photo:** a square with 4px corners, 72px in lists and 144px on the teacher's page. Without a photo: the first letter of the name on gold.
- **Course picture:** 16 by 9. Without a picture: the subject's drawing in green on soft green.
- **Course in a list:** a white block with the picture on top, then title, subject, teacher and number of lessons. The whole block is the link, as for teachers.
- **Lesson in a list:** drawing (headphones or play), number and title, kind and length, then a label: gold for "free", soft green for subscribers. A free lesson opens its player below itself. Below the length: "stopped at 12:30" in green, or a check mark and "finished".
- **Player:** the browser's own sound or video bar, then two quiet buttons side by side (back and forward 10 seconds), the choice of sound or video with its data per hour, and the speed. Messages (slow connection, finished) stand directly under the bar. While it loads, it keeps its height.
- **Course I started:** a white block with a small picture, title, subject and teacher, a green progress bar with "finished lessons: 1 of 2" in words, and one button that continues.
- **Progress of an upload:** a green bar 12px high on soft green, with the percentage and size in words below it.
- **Choosing a file:** our own button in the page's language, never the browser's.
- **Teacher in a list:** a white block with photo, name, subjects, experience and school. The whole block is the link; its border turns green under the mouse.
- **Subject filter:** one block for each subject with its line drawing; the picked one is dark green. One row to swipe on phones.
- **List that admins order:** one white block per item with up and down arrow buttons, and an "Edit" part that opens inside the block.
- **Search and teacher pages:** a dark green area on top with the title or the teacher, and the content below on the light background, at full page width.
- **Scenery:** pyramids and sun along the bottom edge of a dark green area. Never mirrored, never behind text.
- **Line drawings:** 24px or 32px, 1.75px lines, in the text colour or `primary`; gold only on dark green.
- **Start page:** areas in dark green, white and light green, with feature blocks of different sizes in white, gold and greens. It speaks about learning and teachers, not about internet problems. No invented numbers, prices or reviews; sample names and lessons are marked as examples.
- **Keyboard focus:** a 3px outline, dark green on light backgrounds and gold on dark green.
- **Playback choice:** audio only comes first, then light video, then clear video.

## Motion

- Movement explains or welcomes: pyramids rise, a phone plays a lesson, a drawing draws itself, blocks appear on scroll. Repeating movement is slow and small.
- CSS only (`apps/web/src/app/globals.css`), no animation library or video.
- With "reduce motion" switched on, or in a browser without scroll timelines, content is shown finished. Nothing may depend on an animation to be readable.
- At the top of the start page a phone rises in front of the sun and plays a lesson, with subject tiles floating slowly around it. Drawings further down move only while they are on the screen. Move whole elements (`transform`, `opacity`), and avoid endless movement inside a large drawing: it can stutter.
- The logo itself never moves. Forms have no movement except the scenery beside them.
- A modal rises 24px and fades in over 0.2 seconds, and the page behind it dims; with reduce motion it just appears.

## Do's and Don'ts

- Do use inline SVG and flat shapes; mobile data is expensive.
- Do keep clear space around the logo of at least one dot's width.
- Don't recolour, stretch or mirror the logo, in either language.
- Don't use photos where a drawing or initials will do.
