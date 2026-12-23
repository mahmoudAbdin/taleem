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

## Typography

IBM Plex Sans Arabic for Arabic and English, in two weights only (400 and 700), because each weight is data the student pays for. Display text drops to about 40px on phones. No text below 14px.

## Layout & Spacing

Arabic is right-to-left and designed first; English mirrors it. Content is at most 1160px wide with 24px side margins (20px on phones). Every screen works at phone width.

## Elevation & Depth

Flat. Separate areas with colour and thin lines, not shadows.

## Shapes

8px corners on buttons and inputs. 4px or square corners on small blocks such as lesson numbers and initials.

## Components

- **Buttons:** one main button per area, at least 48px high.
- **Inputs:** visible label above the field; the error message sits under the field.
- **Email, password and code fields:** typed left-to-right, also in Arabic.
- **Field errors:** all missing or wrong fields are marked when the form is sent, and the first one gets the cursor.
- **Password fields:** a Show/Hide button inside the field.
- **Messages:** a flat block with a 4px bar at the reading start: green on `surface-soft` for information, red on white for errors.
- **Choice between two options** (student or teacher): two large tappable blocks; the picked one has a green border, `surface-soft` background and bold text.
- **Account and form pages:** one column at most 480px wide, also on desktop.
- **Keyboard focus:** a 3px outline, dark green on light backgrounds and gold on dark green.
- **Playback choice:** audio only comes first, then light video, then clear video.

## Do's and Don'ts

- Do use inline SVG and flat shapes; mobile data is expensive.
- Do keep clear space around the logo of at least one dot's width.
- Don't recolour, stretch or mirror the logo, in either language.
- Don't use photos where a drawing or initials will do.
