---
name: MeperFolio
description: A hard-edged, mono-voiced portfolio on the Omarchy palette contract, with two fixed exits and a scrolling deck of work.
colors:
  canvas: "#1a1b26"
  surface-1: "#1f2230"
  surface-2: "#24283b"
  hairline: "#24283b"
  hairline-strong: "#414868"
  ink: "#c0caf5"
  ink-muted: "#a9b1d6"
  ink-subtle: "#8b93b8"
  primary: "#9ece6a"
  on-primary: "#0c0e10"
typography:
  display-lg:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "clamp(2rem, 1.2rem + 2.8vw, 3.5rem)"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.032em"
  display-md:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "clamp(1.75rem, 1.35rem + 1.4vw, 2.5rem)"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  monogram:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "28px"
    letterSpacing: "0.08em"
  card-title:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "1.375rem"
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: "-0.018em"
  title-sm:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.3
  body-lg:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.006em"
  body:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.2
  control:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
  meta:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  none: "0px"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "96px"
components:
  exit-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "48px"
  exit-secondary:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "48px"
  nav-row:
    textColor: "{colors.ink-muted}"
    typography: "{typography.body}"
    padding: "0 12px"
    height: "40px"
  nav-row-active:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
  project-card:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
  tag:
    textColor: "{colors.ink-muted}"
    typography: "{typography.meta}"
    rounded: "{rounded.none}"
    padding: "4px 8px"
---

# Design System: MeperFolio

## Overview

The site speaks in a terminal voice without dressing up as a terminal. Headlines are monospaced and loud, prose is quiet Geist, every edge is square, and one accent per palette does all the pointing. The world comes from Omarchy; its full analysis lives in `DESIGN-omarchy.md`. This file describes what MeperFolio builds with it.

Two audiences share the page equally, recruiters and clients, so the identity column always shows two exits: hire, or commission a project. Everything else is evidence.

**Key Characteristics:**

- A fixed identity column beside a scrolling deck of sections.
- 22 interchangeable palettes behind one token contract.
- Zero radius, 1px hairlines, no blurred shadows.
- Full-bleed project art as the only other source of colour.

## Colors

The frontmatter holds Tokyo Night, the reference palette. At runtime every role is an alias onto a `--t-*` token in `src/styles/themes.css`, re-pointed by `html[data-theme]`.

### Primary

- **Accent** (`--color-primary`): the hire button, the active row's count, the featured project's site link, focus rings and the caret.

### Neutral

- **Canvas, surface-1, surface-2:** page, panel, and active or hovered state.
- **Hairline, hairline-strong:** separation, and interactive borders.
- **Ink, ink-muted, ink-subtle:** titles, prose, metadata.

### Named Rules

**The One Accent Rule.** A palette has one accent. Technologies, categories and issuers never get a colour of their own.

**The Generated File Rule.** `themes.css` is generated and never edited by hand. Contrast corrections live in `src/styles/contrast-overrides.css`.

**The AA Everywhere Rule.** Text reaches 4.5:1 on canvas, surface-1 and surface-2 in all 22 palettes. `tests/contrast.test.ts` measures tokens; `tests/visual.test.ts` measures rendered cards.

## Typography

**Display and Label Font:** JetBrains Mono Variable. **Body Font:** Geist Variable.

### Hierarchy

- **Display large:** the name, at most two lines on desktop.
- **Display medium:** section headings.
- **Card title:** the featured project and the role in Experience. **Title small:** grid cards.
- **Body large:** the About paragraph, up to 62ch. **Body:** descriptions, navigation and buttons.
- **Body small and control:** contact links, secondary actions, toolbar.
- **Meta:** categories, counts and dates, with tabular numerals.

### Named Rules

**The Twelve Pixel Floor.** No visible text renders below 12px.

**The No Kicker Rule.** Headings carry no eyebrow and no number. Category and dates go in a meta row after the title.

## Layout

- **1024px and up:** two columns inside 80rem. The identity column is fixed with a 400px measure shared by exits, links and navigation. Only the deck scrolls; the document never does.
- **Below 1024px:** one column. Section navigation sticks to the top and a 56px bar, plus the safe area, holds commands, language, theme and back-to-top.
- **640 to 1023px:** identity and exits sit side by side.
- **Gutters:** 24px on phones, 32px from 640px, 40px on desktop. Identity, navigation, sections and footer share the same left edge.
- **Section rhythm:** 96px above and 32px below on desktop, 64px and 24px below that.
- **Short screens:** the avatar shrinks at 800px of height and disappears at 700px, so both exits always fit.

Projects respond to the deck's width through container queries: compact rows below 480px, two columns from 480px, and a side-by-side featured panel from 560px.

## Elevation & Depth

Depth is tonal: canvas, surface-1, surface-2. Panels use a 1px hairline or the palette's ring token (`--t-elevation`). There are no blurred shadows, glows or gradients. Edge masks appear only where a horizontal row has more items to the right.

## Shapes

Every corner is square. Circles are reserved for the avatar and the theme swatches. Covers run flush to the card's edges, with no inner frame.

## Components

### Exits

The primary fills with the accent and opens the CV dialog, which offers download and email. The secondary is outlined, names MeperSoft below its label, and hovers to surface-2.

### Navigation and Filters

Both use one grammar: the active item takes a surface-2 row, ink text and an accent count. Counts appear only where they inform. Filters are `aria-pressed` buttons on a single line that scrolls when it does not fit.

### Project Cards

One button per card opens the detail dialog. Order: cover, title, one-line meta, one-sentence summary. Meta shows whole words only and folds the rest into `+N`.

Illustrations fill the cover. Wordmarks must stay whole: set `coverColor` in the project's frontmatter to the logo's flat background, and the art is contained over it.

### Featured Project

One project carries `featured: true`. It shows its full description and a direct link to the live site.

### Toolbar

Commands, language and theme form one joined 40px group above the deck. Language order is always ES, EN.

### Signature

`print("I love cats")` types itself at the foot of the identity column, or in the footer below 1024px. It stays small and muted, and is hidden on short screens.

### Motion

One authored moment: the identity column staggers in on load. Section reveals stay within 8px and 300ms. Reduced motion disables both, and content is visible without JavaScript.

## Do's and Don'ts

### Do:

- **Do** keep both exits visible at every desktop size, down to 1024×640.
- **Do** put interface strings in `src/i18n/ui.ts` and everything else in `content/`.
- **Do** keep touch targets at 44px or more below 1024px.
- **Do** check a light and a dark palette before shipping a visual change.

### Don't:

- **Don't** name a raw colour in a component. `coverColor` is the only exception, because it belongs to the artwork.
- **Don't** mark state with a bar on one side of an element.
- **Don't** crop a wordmark or cut a technology name mid-word.
- **Don't** float controls over content.
- **Don't** add availability, location or metrics the owner has not confirmed.
