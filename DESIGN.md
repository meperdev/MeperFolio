---
name: MeperFolio
description: A modern Kinetic Spotlight portfolio powered by 22 interchangeable Omarchy palettes, Geist display typography, live GitHub activity, and an interactive work stage.
colors:
  canvas: "#1a1b26"
  canvas-deep: "#13141c"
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
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 1.5rem + 2.2vw, 3.25rem)"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  display-md:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 1.35rem + 1.4vw, 2.5rem)"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.028em"
  spotlight-title:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.18
    letterSpacing: "-0.024em"
  card-title:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.28
    letterSpacing: "-0.015em"
  body-lg:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.62
    letterSpacing: "-0.006em"
  body:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.56
  body-sm:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 500
    lineHeight: 1.25
  metric:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.03em"
  meta:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.3
rounded:
  xs: "3px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "88px"
components:
  floating-nav:
    backgroundColor: "color-mix(in oklch, var(--color-surface-1) 82%, transparent)"
    rounded: "12px"
    height: "48px"
  exit-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "10px"
    minHeight: "46px"
    padding: "0 20px"
  exit-secondary:
    backgroundColor: "color-mix(in oklch, var(--color-surface-1) 88%, transparent)"
    textColor: "{colors.ink}"
    rounded: "10px"
    minHeight: "46px"
    padding: "0 20px"
  github-pulse:
    backgroundColor: "{colors.surface-1}"
    rounded: "14px"
    padding: "18px 18px 16px"
  spotlight-stage:
    backgroundColor: "{colors.surface-1}"
    rounded: "{rounded.lg}"
  theme-menu:
    backgroundColor: "{colors.surface-1}"
    width: "26.5rem"
    rounded: "14px"
  project-card:
    backgroundColor: "{colors.surface-1}"
    rounded: "{rounded.lg}"
  tag:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.meta}"
    rounded: "5px"
---

# Design System: MeperFolio

## Overview

MeperFolio uses a **Kinetic Spotlight** gallery architecture designed for equal clarity between recruiters and prospective MeperSoft clients. It replaces literal terminal chrome with modern layered dark/light surfaces, `Geist Variable` display typography, refined radii, and purposeful 60fps motion — while preserving the signature 22-palette Omarchy token engine, single-accent discipline, cat mascots, and `print("I love cats")` personal note.

## Colors

The frontmatter lists Tokyo Night (reference dark palette). At runtime, every role aliases onto `--t-*` tokens in generated `src/styles/themes.css`, switched instantaneously via `html[data-theme]` and `html[data-mode="dark"|"light"]`.

- **Single Accent Rule:** Each palette supplies one `--color-primary` driving CTAs, active dock/filter indicators, focus rings, the heatmap crest, and the caret.
- **Generated File Rule:** Never hand-edit `src/styles/themes.css`; place palette-derived WCAG AA corrections in `src/styles/contrast-overrides.css`.
- **Heatmap Ramp:** GitHub contribution levels `0–4` map strictly onto `--t-field-bg`, `--t-field-dim`, `--t-field-mid`, `--t-field-lit`, and `--t-field-crest`, so every dark and light palette stays cohesive.
- **AA Everywhere Rule:** `tests/contrast.test.ts` enforces >= 4.5:1 on all 22 palettes + `:root`.

## Typography

- **Display, Navigation, Controls & Prose:** `Geist Variable` (weight `600` for headings with tight `-0.035em` display tracking).
- **Telemetry & Data Only:** `JetBrains Mono Variable` for contribution totals, `@meperdev`, dates, stack pills, `kbd`, and `print("I love cats")`.
- **Twelve Pixel Floor:** No visible text renders below `12px`.
- **No Kicker Rule:** Headings carry no eyebrow labels or chapter numbers.

## Layout & Topology

- **Natural document scroll:** No locked `100vh` outer container or trapped inner scroller.
- **Desktop (`>= 1024px`):** Centered floating pill header (`FloatingNav`) above an asymmetric `5fr / 7fr` hero (`HeroSpotlight`):
  - Left column: real `/avatar.jpeg` portrait (`108–112px` circular frame), name, role/stack, dual hire/MeperSoft exits, contact links, live `GithubActivity` pulse card, and `print("I love cats")`.
  - Right column: full-height interactive auto + manual project carousel (`data-spotlight-stage`, 5.5s progress segments, prev/pause/next controls, swipe & arrow keys).
- **Below the fold:** `About` (`5fr / 7fr` prose + 2×2 stack cards) → `Experience` (elevated card; timeline sheen for multi-entry roles) → `Projects` (balanced `4×3` grid in `Todo` view via `span 2` featured card, crisp `7px` SSR-visible filter chips, FLIP transitions) → `MeperSoft` Studio commission band (dark/light lockup swap) → `Certifications` → Footer colophon.
- **Mobile (`< 1024px`):** Sticky horizontal section nav + fixed `56px` frosted `BottomBar` (`44px+` touch targets, theme menu opening upward, footer clearance).

## Motion & Interaction

- **Focal entrance:** Short staggered hero arrival + column-wave reveal on the visible `6m` GitHub heatmap (settled under `~700ms`).
- **Continuity:** GPU-translated sliding pill indicator in `FloatingNav`, directional `260ms–280ms` slide transitions on the full-height hero carousel (auto-advances every `5.5s`, pauses on hover/focus/hidden/reduced-motion), FLIP (`Web Animations API`) glide on catalog filtering, instant fade on `1a` heatmap switch.
- **Feedback:** Inner-surface hover lift (stationary button hit target), rAF-throttled pointer specular sheen on fine pointers, stationary GitHub day hover ring (no `scale()` jitter or spurious `6m` scrollbar) with non-clipping keyboard/hover tooltips, and fast `120ms/140ms` blur-free modal scrims for instant opens.
- **Reduced motion:** `prefers-reduced-motion: reduce` collapses spatial movement while keeping state changes legible.
- **Keyboard discipline:** No global scroll-hijacking arrow keys; `ArrowLeft`/`ArrowRight` are scoped strictly to the Spotlight Dock and heatmap grid; `Ctrl/Cmd+K` opens the zero-`<input>` command palette; `Escape` closes active overlays.

## Do's and Don'ts

- **Do** derive shadows, tints, and borders via `color-mix(in oklch, ...)` from semantic tokens so all 17 dark and 5 light palettes adapt automatically.
- **Do** keep `html[data-mode]` `.asset-dark`/`.asset-light` rules outside `@layer base` so component `display` rules cannot reveal both lockups.
- **Don't** hardcode raw hex colours outside project frontmatter `coverColor`.
- **Don't** shrink the Spotlight Dock cards below `108px` or replace `/avatar.jpeg` with initials.
- **Don't** fabricate availability, location, testimonials, or unverified metrics.
