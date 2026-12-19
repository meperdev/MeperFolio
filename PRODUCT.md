# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally (confirmed by the owner, 2026-12-17):

- **Recruiters and hiring engineers** evaluating Santiago Villabona as a junior full-stack developer. They scan for role, stack, real experience, proof of work and a CV, often arriving from a shared link (LinkedIn, a job application).
- **Prospective clients** looking for custom software. They look for shipped work for real clients, the kind of products he builds, and a clear way to commission a project through MeperSoft, his studio.

## Product Purpose

A bilingual (es/en) personal portfolio that turns a visit into one of two actions: hire Santiago (CV + email) or commission a project (MeperSoft). Success means either audience can tell who he is, what he builds and how to reach him within the first viewport, and can verify it through the projects without hunting.

## Positioning

A working developer's portfolio that is itself a product of his own studio: the projects on it are live apps and open-source tools under the MeperSoft brand (mepersoft.app subdomains), plus published Omarchy plugins and developer tooling (an MCP server, a Herdr mod). The site doubles as proof of craft.

## Operating Context

- Visitors land on desktop from job platforms and on phones from shared links; both must work fully.
- The page is static (Astro, `output: 'static'`), deployed on Vercel at `https://folio.mepersoft.app`.
- Content lives in Markdown collections under `content/<collection>/<locale>/`; the owner edits content, not components.

## Capabilities and Constraints

- Sections: About, Projects (apps, websites, Omarchy plugins, developer tools), Experience, Certifications.
- Bilingual es/en; Spanish is the default locale.
- 22 runtime colour palettes behind one `data-theme` token contract, one picked at random on first visit and persisted.
- Command palette (Ctrl/Cmd+K), CV preview modal, project detail modal, GitHub star counts fetched at build time.
- Test suite: vitest with source invariants plus rendered checks in a real Chromium (`tests/visual.test.ts`).
- Undecided, not to be invented: an availability status ("open to work") and a city/location line.

## Brand Commitments

- Name: Santiago Villabona; studio: MeperSoft.
- Visual world: The **Kinetic Spotlight** modern gallery built on top of the 22 runtime Omarchy colour palettes (`src/styles/themes.css` + `src/styles/contrast-overrides.css`), single chromatic accent per palette, refined radii, `Geist Variable` display/UI typography, and restrained `JetBrains Mono Variable` for telemetry/data. Less literal terminal chrome, same palette-switching DNA.
- Real portrait photo (`/avatar.jpeg`) in the hero, cat mascots in the MeperSoft project covers, real build-time GitHub contributions (`@meperdev`), and `print("I love cats")` as a personal signature.

## Evidence on Hand

- Projects with live URLs and repositories: `content/projects/*` (A y G Negocios Internacionales is real client work).
- Omarchy plugins with marketplace pages: `content/plugins/*`.
- One professional role: `content/experience/*`.
- Three Anthropic certifications: `content/certifications/*`.
- CV PDFs: `public/cv/cv-es.pdf`, `public/cv/cv-en.pdf`.
- No testimonials, client logos or metrics beyond what project descriptions state; do not fabricate any.

## Product Principles

1. Two clear exits on every screen: hire or commission.
2. Show the work, not adjectives: every claim points at a project, a repo or a document.
3. Content-driven: the owner changes Markdown, never component code, to update the site.
4. Each locale is a first-class page with its own URL.

## Accessibility & Inclusion

WCAG 2.2 AA text contrast in every palette, keyboard-complete navigation (including the palette and modals), visible focus, reduced-motion respected, touch targets of at least 44px on touch layouts.
