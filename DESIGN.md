---
name: MambaMomentum
description: Spanish-language activity journal for focus, training, habits and tasks.
colors:
  canvas: "#e9eeea"
  surface: "#ffffff"
  ink: "#1e2a24"
  muted: "#55635b"
  line: "#cad6ce"
  accent: "#17704a"
  accent-soft: "#d5f3e2"
  on-accent: "#ffffff"
  danger: "#ac2525"
  training: "#b86a12"
typography:
  body:
    fontFamily: Archivo
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
---

## Overview

Make today's next action easy to find. Show personal history without ranking people.
On the dashboard, lead with today's minutes and training status, then the daily trail,
then aggregate trends. Keep Spanish UI labels short enough for narrow screens.

## Colors

Use semantic utilities backed by `frontend/src/index.css`. The frontmatter lists
light values. The root `.dark` class switches the same roles:

| Role | Dark | Usage |
| --- | --- | --- |
| canvas / surface | #26302b / #2c3931 | Page / raised work area |
| ink / muted | #e9eeea / #a9b8af | Primary text / secondary labels and placeholders |
| line | #495b50 | Separators, not the only indicator of focus |
| accent / on-accent | #5fc792 / #08251a | Focus activity, primary actions / their labels |
| accent-soft | #103923 | Selected day behind ink |
| training | #eba84a | Training bars and markers, not small body text |
| danger | #ffa7a7 | Error text and destructive actions |

## Typography

Serve the local Archivo variable font. Pair a bold 30–36 px page title with
16 px body text and 14 px supporting labels. Reserve the larger 36–48 px
heading for today. Use tabular numerals for changing values. The timer uses
118% stretch and -0.025em tracking to keep the clock easy to scan.

## Layout

Center the main column at 80rem maximum, with 16 / 24 / 32 px side gutters
at base / sm / lg. Wrap controls before clipping labels. Stack history below
the main action on mobile. Keep horizontal scrolling local to the board.

## Elevation & Depth

Separate sections with whitespace or a thin line. Use a surface for a distinct
work area, and a dim backdrop only for modal interactions.

## Shapes

Use 8 px radii on buttons and 16 px on dialogs. Keep primary controls at
least 44 px tall. Pair chart color with shape, labels and a readable value.

## Components

- Reuse Button, Field and Dialog from `frontend/src/components/ui`. Give every
  field a visible label. Restore focus to the trigger when a dialog closes.
- Offer the skip link before navigation. Use a visible accent outline for keyboard
  focus. Keep keyboard alternatives to drag and drop and announce board moves.
- Announce loading with a status. Reserve chart height while fetching. Only
  describe a list as empty after a successful response.
- Use LoadError for failed reads. Name the affected data and offer “Reintentar”
  in place. Keep form errors near their fields. Never retry a write automatically.
- Dialogs enter over 160 ms from 6 px below their resting position. With reduced
  motion, omit the entrance and transitions. Keep chart bars static.

## Do's and Don'ts

- Check both themes at 375 and 1440 px, with empty, populated and failed data.
  Verify text contrast (4.5:1 for body text, 3:1 for large text) and keyboard focus.
- Keep calendar days local. Do not render missing network data as zero activity.
- Do not use color alone to mark a training day, selected date or error.
