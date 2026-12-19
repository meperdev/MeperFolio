# Redesign v2 — Kinetic Spotlight + Real GitHub Contributions

Objective: Replace the rejected `feat/redesign` split-sidebar layout with the user-selected **Kinetic Spotlight** portfolio (`seed:966d90610a41cb6a`), integrating real `@meperdev` GitHub contributions, a real `/avatar.jpeg` portrait, taller visual dock cards, MeperSoft studio context, and 60fps purposeful motion while keeping the 22-palette token system.
Branch: `feat/redesign` | Delivery strategy: `ask-on-risk` | Test runner: `npm run check && npm test`

## Specs

- **S1** Replace the last redesign with a higher-craft, faster, better-animated visual & UX overhaul: `"requiero de un redesign de nuevo porque no me gusto nada el ultimo"` / `"si le daras una mejora visual, calidad y animacion x1000. Optimizada y rapida claro"`.
- **S2** Keep the 22-palette Omarchy token system & personal signature (`cat` mascots, `print("I love cats")`), while dialing back literal Omarchy terminal chrome: `"no desecharemos la intencion de Omarchy"` / `"Intenta entonces no darle tanto OMarchy"`.
- **S3** Add a real GitHub contributions heatmap connected to `@meperdev` synced with the active palette ramp: `"Se le puede meter algo asi: de mis contribuciones tipo conectado inclusive al gh, se podria?"`.
- **S4** Build the locked **Kinetic Spotlight** composition (`.impeccable/mocks/decision/kinetic-spotlight.html`, `buildPath: code`): floating pill nav, asymmetric `5fr / 7fr` hero with identity + exits + GitHub pulse left and interactive Spotlight Stage + 5-card horizontal Project Dock right.
- **S5** Give the bottom dock cards noticeably more vertical height/presence: `"Lo unico que me incomoda es que las cards de abajo sean tan necesriamente pequeñas, dale un poco mas de altitud"`.
- **S6** Render Santiago's real photo (`/avatar.jpeg`) in place of the `SV` circle placeholder: `"y creo ver buen esapcio para mi foto en lugar del circulo de SV"`.
- **S7** Preserve bilingual static routes (`/` and `/en/`), Markdown-driven content (`content/`), dedicated MeperSoft Studio context (`content/projects/<locale>/00-mepersoft.md`), updated CVs (leave unstaged `public/cv/cv-{es,en}.pdf` untouched), WCAG AA across all 22 palettes, keyboard accessibility, and `prefers-reduced-motion`.
- **S8** Delegate core UI/UX & motion implementation to Gemini Helium and verify the rendered site against the chosen layout: `"recuerda delegarle al Helium y revisar que el diseño sea el decidio, tmetele duro a esa ui/ux"`.

## Tasks

- [x] **T1** (`S3`, `S7`, route: inline): Build fail-soft GitHub contributions fetcher/parser (`src/lib/github-contributions.ts`), wire `contributions` & `studio` into `src/lib/page-data.ts`, add bilingual UI strings in `src/i18n/ui.ts`, add unit tests in `tests/github-contributions.test.ts`. — Commit `02bf4cf`; 53/53 focused tests green.
- [x] **T2** (`S1`–`S8`, route: delegated → `helium-ui-builder` on `Gemini Helium (XHigh)`): Implement Kinetic Spotlight shell, natural document scroll, floating pill nav, `/avatar.jpeg` hero, interactive Spotlight Stage + taller 5-card dock, `GithubActivity.astro`, `StudioBand.astro`, FLIP-filtered catalog, styled Experience/Certifications/About, upgraded modals/cmdk, and 60fps reduced-motion-safe choreography. — Commit `69601d7`; deleted unused `Hero.astro`, `SiteNav.astro`, `Toolbar.astro`.
- [x] **T3** (`S3`–`S7`, route: inline): Update `tests/structure.test.ts` and `tests/visual.test.ts` for Kinetic Spotlight invariants and Chromium pixel/geometry checks; pass `npm run check && npm test`. — Commit `ec4ffa2`; `astro check` 44 files, 0 errors, 0 warnings; `vitest run` 11/11 files, 92/92 tests passed.
- [x] **T4** (`S1`, `S4`–`S6`, `S8`, route: inline + fresh read-only reviewer): Capture desktop/mobile/light/swap/1y views, apply pixel & contrast fixes (`--color-primary-text` AAA in `catppuccin-latte`, `0px` stage swap shift, `1a` left-edge fade + `6m` 26 weeks, `44px` mobile range buttons, unlayered `.asset-dark`/`.asset-light` swap, scroll-reveal sweep, balanced `4×3` grid, `LocalTrees` white-ring crop). Final independent finish reviewer verdict: **`ship`**.
- [x] **T5** (`S7`, route: inline): Sync `PRODUCT.md` and rewrite `DESIGN.md` from built code, finalize work-unit commits on `feat/redesign` (leaving `public/cv/cv-{es,en}.pdf` untouched), update Engram mirror & architecture summary.

## Log

- **L1** (2026-12-18): `"requiero de un redesign de nuevo porque no me gusto nada el ultimo. POnte al dia y vuelves para decirte que tengo pensado. Y tu tambien con una sugerencia"`
- **L2** (2026-12-18): `"Seguiremos tus sugerencias, no desecharemos la intencion de Omarchy, pero si le daras una mejora visual, calidad y animacion x1000. Optimizada y rapida claro, lo bueno es que no es mucho contenido que mostrar jaja. De todas formas recuerda delegarle al Helium y revisar que el diseño sea el decidio, tmetele duro a esa ui/ux."`
- **L3** (2026-12-18): `"Se le puede meter algo asi: de mis contribuciones tipo conectado inclusive al gh, se podria? Bueno para darle el toque"` — verified `https://github.com/users/meperdev/contributions` returns 3,173 contributions across 371 days (`2025-12-14` → `2026-12-19`) with exact tooltip counts and `data-level` 0–4. Using Option A (build-time static fetch with fail-soft fallback, matching `stars` in `page-data.ts`).
- **L4** (2026-12-18): `"NO me gustan las opciones, genera nuevas con lo de las contribuciones"` / `"Intenta entonces no darle tanto OMarchy"`
- **L5** (2026-12-18): Decision locked on `kinetic-spotlight` (`seed:966d90610a41cb6a`, Round 1 re-roll, `buildPath: code`) with steer: `"Lo unico que me incomoda es que las cards de abajo sean tan necesriamente pequeñas, dale un poco mas de altitud y creo ver buen esapcio para mi foto en lugar del circulo de SV"`.
- **L6** (2026-12-18): Closed with commits `02bf4cf`, `69601d7`, `ec4ffa2` + docs close commit on `feat/redesign`. Verified `astro check` (0 errors, 0 warnings, 6 pre-existing zod hints in `src/content/schemas.ts`), `vitest run` (11/11 files, 92/92 tests including Chromium checks), `shiftPx: 0`, `hasLeftFade: true`, `mobileRangeBtnHeight: 44`, `catppuccin-latte` active accent contrast 7.10–8.57:1. Independent finish review verdict: `ship`. Not pushed; `public/cv/cv-{es,en}.pdf` left untouched.
