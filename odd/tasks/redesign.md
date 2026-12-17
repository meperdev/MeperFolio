---
objective: Restructure and re-craft the portfolio inside its existing Omarchy world: per-locale routes, a decisive identity column with two exits (hire / commission), reorganised sections, a real type floor and full responsive support.
branch: feat/redesign (from main @ 8e223b8; owner WIP committed first as 5dd0907)
delivery: ask-on-risk; push/PR are the owner's decision
runner: vitest (npm test) + npx astro check + npm run build; rendered checks in tests/visual.test.ts need /usr/bin/chromium
---

## Specs

S1 — Keep the intent and the type of design.
Quote: "Necesito un rediseño que mantenga la intencion y el tipo de diseño que tenia. Pero esta 1. simple 2. mal gestionado y organizado."
Keep: the Omarchy token contract and all 22 palettes (`src/styles/themes.css`, `src/lib/themes.ts`), JetBrains Mono headlines + Geist body, zero radius, ring elevation (no blurred shadows), one accent per palette, split layout on lg+ (fixed identity column + scrolling deck), command palette, card detail modal, CV modal, reveal motion with reduced-motion respected. Change: hierarchy, organisation, type scale, controls, responsive behaviour, code organisation.

S2 — Per-locale routes (approach A, approved: "Si").
- `/` renders Spanish (default locale) and `/en/` renders English, both statically generated from the SAME components. No `data-locale` duplication anywhere: each page ships one language only.
- All UI strings live in one dictionary module (e.g. `src/i18n/ui.ts`) typed so a missing key in either locale is a type error; components receive `locale` and read strings from it. Content keeps coming from `content/<collection>/<locale>/`.
- The language switch is a real link to the other locale's URL. Client script appends the current section hash and persists the choice in localStorage (`locale` key, existing helpers in `src/lib/i18n.ts`). The theme already persists and must survive the switch.
- On `/` only, an inline head script redirects to `/en/` (preserving hash) when the stored locale is `en` (an explicit earlier choice). No browser-language sniffing (see L8). Never redirect from `/en/`.
- Each page sets `<html lang>`, `<link rel="canonical">`, `hreflang` alternates (es, en, x-default → `/`), localised `<title>`/description, and localised `og:locale`. OG image may stay single.

S3 — Identity column with two exits (audience: "un reclutador y cliente por igual").
Order, top to bottom: avatar (72px circle) + name (display, 2 lines max on lg) + role (`site.role`) + stack line derived from the about lead (e.g. "React & TypeScript · .NET · Python · SQL"); then the two exits; then the contact links row; then the section nav; then the terminal signature at the bottom.
- Primary exit "Contratarme" / "Hire me": brand-filled button (radius 0, `on-primary` ink). Opens the existing CV modal, whose titlebar gains two actions: "Descargar PDF"/"Download PDF" (link to the PDF, `download`) and "Escribirme"/"Email me" (`mailto:`).
- Secondary exit "Encargar un proyecto" / "Start a project": ghost button with a sub-label "vía MeperSoft"/"via MeperSoft". Target: `site.studio.url` when set in content, otherwise `mailto:<email>?subject=` with a localised subject ("Proyecto con MeperSoft" / "Project with MeperSoft"). Add the optional `studio: { name, url? }` field to the site schema and content (name MeperSoft, url left unset — do not invent one).
- Contact links: LinkedIn · GitHub · Email as icon + text links (text visible from sm up), 44px touch height under lg. Email click copies the address with a toast/inline confirmation AND keeps `mailto:` as href fallback.
- Section nav: label + right-aligned mono count (projects count = listed projects + plugins; experience entries; certifications). No 01–04 numbers (see L7). Active item: full-row `surface-2` tint, ink label, brand-coloured count — never a one-sided bar (existing scroll-spy behaviour kept).
- No eyebrow/kicker label above the name or any heading (the current "— DESARROLLADOR JUNIOR" and "— 01" eyebrows go; see L7).
- Signature: the `print("I love cats")` typing line, small and muted, pinned to the bottom of the column on lg; never the protagonist.
- No availability badge and no city line (S12).

S4 — Section order: Sobre mí, Proyectos, Experiencia, Certificaciones (nav, palette and deck all follow the same order). Section headings carry no number and no eyebrow; spacing above a heading is larger than below it.

S4b — Motion and browser surfaces (craft floor). One authored moment: the identity column's first-load entrance (staggered, out-expo). Deck reveals become subtle (short distance, short duration) and content is visible by default without JS. Theme text selection, caret, scrollbars, focus rings (2px brand outline with offset) and tabular numerals from the palette.

S5 — About.
- The body paragraph at reading size (body-lg, max ~62ch, ink colour) replaces the pipe-separated lead as the main text.
- Below it, a "Stack" definition grid with groups from a new optional about frontmatter field `skills: [{ group, items[] }]`. Author it in both locales from facts already in content (the about lead, experience tags, project stacks): Frontend (React, TypeScript, Next.js, Astro, Tailwind CSS), Backend (.NET, Blazor, Python, Go, Node.js only if a project uses it), Datos/Data (SQL Server, PostgreSQL, Supabase, IndexedDB), IA y flujo/AI & workflow (Agentic coding workflows, MCP, Claude Code). Only items evidenced in content. Grid: 2 columns from sm up, 1 column below.

S6 — Projects.
- MeperSoft leaves the grid: projects schema gains `listed: boolean` (default true); `content/projects/*/00-mepersoft.md` gets `listed: false`. It stays as content (studio data).
- Featured: projects schema gains `featured: boolean` (default false); A y G Negocios Internacionales gets `featured: true` in both locales. Rendered first, large: cover beside text on wide deck widths (cover ~40%), stacked below; full description, stack, and its actions (site/repo) visible without the modal.
- One filter, no pager, no tabs-within-tabs: "Todo · Apps · Webs · Plugins · Herramientas" / "All · Apps · Websites · Plugins · Tools", each with a count. Herramientas/Tools = categories `mcp` + `herdr-mod`. Buttons with `aria-pressed`; filtering keeps keyboard focus and announces the result count (polite live region). Works without JS by showing everything.
- The featured card appears under Todo; under a category filter it shows as a regular card if it matches.
- Card anatomy, in order: cover (consistent aspect ratio, brand art centred and never stretched), title, category label, one-sentence summary (first sentence of the description, clamped to 2 lines), up to 4 stack tags + "+N". Whole card is one button opening the existing detail modal (full description, stack, repo, marketplace, stars, site). Cards in a row share height.
- Grid: 1 column below 480px, 2 columns from 480px of deck width up (use container queries on the deck, not viewport width).

S7 — Experience and certifications.
- Experience: a role card (role, company, dates, bullets, tags). The vertical timeline treatment only renders when there is more than one entry.
- Certifications: clean rows (title, issuer, date right-aligned in mono), every row fully visible (no faded last row), linking to `url` when present.

S8 — Controls.
- lg+: one joined toolbar at the top-right: [⌘K palette] [ES | EN] [Tema ▾ current palette]. The back-to-top button leaves the toolbar (the palette and nav cover it).
- Below lg: nothing floats over content. A sticky top section nav (horizontal, scrollable, active state) appears once the identity block scrolls away, and a fixed bottom bar (height ≥ 56px + `env(safe-area-inset-bottom)`) holds palette, language, theme and back-to-top, each ≥ 44×44px. The page reserves bottom padding so the last content and the footer are never covered. The theme menu opens upward from the bar, inside the viewport.

S9 — Type and contrast floor.
No text below 12px (labels, tags, counts, kbd included). Body copy 15–16px on mobile, 16–18px for the about paragraph. Labels may stay mono uppercase with modest tracking. Text meets WCAG AA contrast against its background in every one of the 22 palettes (tags and muted text included) — add a test that computes it from the palette tokens.

S10 — Responsive ("Tambien recuerda darle buen soporte de responsive").
Must hold with no horizontal overflow, no clipped controls and no overlap at: 360×740, 390×844, 768×1024, 1024×640 (short laptop: the identity column must fit without internal scroll), 1280×800, 1440×900, 1920×1080. 640–1023px: identity block lays avatar+name beside the two exits. Respect `prefers-reduced-motion` and safe-area insets.

S11 — Organisation of the code ("mal gestionado y organizado").
`src/pages/index.astro` (and `src/pages/en/index.astro`) only compose: data loading and grouping move to `src/lib/` helpers; markup lives in components; repeated inline SVG icons move into one icon component; styles are organised per concern (tokens/base, layout, components) instead of one 1,150-line file growing forever. `DESIGN.md` is replaced by the real system (the Omarchy world plus the new components), so it no longer describes Linear.

S12 — Do not invent facts. No availability status, no city, no new claims or metrics. All new copy is UI wording or derived from existing content.

S13 — Quality bar ("metele lo mas duro OPUS que exista, revisa bien lo que escribe el woker y que el diseño sea lo que decidiste").
The parent reviews every worker diff against these specs; impeccable detector + finish review run on the result; the suite (`npm test`, `npx astro check`, `npm run build`) is green at the end, with tests updated to pin the new structure (they currently pin tabs/pager/clusters that S6/S8 remove).

## Tasks

| ID | Specs | Route | Status | Commit / evidence |
|----|-------|-------|--------|-------------------|
| T1 | S11-S13 | inline (parent) | done | PRODUCT.md + this document |
| T2 | S1, S2, S11, S13 | delegated (owner asked for a worker; context backstop) | done | 2fec844 — RED: ui.test missing module, 6 per-locale failures; GREEN 88/88; parent fix: no navigator.language redirect (L8) |
| T3 | S3, S4, S4b, S8, S9, S10 | delegated (same worker, continued) | done | 9ae8b10 — RED: contrast 9 ink-subtle + rose-pine on-primary; shell 5/6 failing; parent review sent 6 blockers (generated themes.css hand-edited, ragged column measure, About count, signature placement, double gutter, nav affordance) all fixed with tests; GREEN 102/102 |
| T4 | S5, S6, S7, S9, S10 | delegated (same worker, continued) + parent fixes | done | a4f586a — parent review sent 5 blockers (nested covers, cut tags, summaries ending in a colon, raw dates, double hairline); parent fixed the cropped wordmark (`coverColor`), document overflow on short laptops, filter wrap and ES/EN order; GREEN 115/115 |
| T5 | S9-S13 | inline (parent): detector + finish review + DESIGN.md | done | c5169b3 — GREEN 116/116, astro check 0 errors; detector: 4 findings, all benign (PDF white, two mask blacks, modal image filled at runtime) |

## Log

L1 (2026-12-17, owner): "Necesito un rediseño que mantenga la intencion y el tipo de diseño que tenia. Pero esta 1. simple 2. mal gestionado y organizado. 3. Quiero un buen Opus 5.5 detras de esas desiciones de diseño."
L2 (2026-12-17, owner, audience): "un reclutador y cliente por igual"
L3 (2026-12-17, owner, approach A per-locale routes): "Si"
L4 (2026-12-17, owner, structure approved): "SI, metele lo mas duro OPUS que exista, revisa bien lo que escribe el woker y que el diseño sea lo que decidiste. Tambien recuerda darle buen soporte de responsive."
L5: Baseline: `tests/visual.test.ts > keeps every project card the same size…` already fails on main (expects "Hogar", content says "MeperHome" since 8e223b8). Known base failure; T4 rewrites that test.
L7: Impeccable craft floor bans eyebrows/kickers above headings and one-sided bars as state markers, and defaults against section numbers that carry no information. S3/S4 updated: no eyebrows, no 01–04 numbers, nav active state as row tint + brand count. Mono headlines stay: the Omarchy world is pinned by the owner (S1).
L8: T2 review (parent): dropped the navigator.language redirect from S2 — Googlebot renders JS as en-US and would be bounced from `/` to `/en/`, de-indexing the Spanish page; only a stored explicit choice redirects now.
L9: T4 decision (parent): tags become monochrome (ink-muted text, hairline border, mono 12px). The per-tech colour tags were the page's second..sixth chromatic accents, broke the one-accent rule of the Omarchy world and fell below AA on light palettes. Category is shown in a meta row AFTER the title, never as a label above it.
L10: T5 finish review was done by the parent over rendered captures, not by an independent reviewer. `gentle-ai review assess` over 5dd0907..a4f586a: medium, review_due false (under_budget). Tags: cards carry plain-text meta instead of the tag row named in S6.
L11: Not verified: the CV PDF inside the dialog (headless Chromium renders it blank) and physical phones.
L6: Owner WIP (LocalTrees + Herdr mod entries) committed on this branch as 5dd0907 before any redesign edit. `public/cv/*.pdf` show unrelated local modifications: left untouched, never staged.
