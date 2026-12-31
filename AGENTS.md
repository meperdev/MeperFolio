# AGENTS.md

Astro static portfolio (MeperFolio) with one Vercel function, `api/contact.ts`. Read `PRODUCT.md` for intent and `DESIGN.md` before any visual change.

## Cycle contract

Project data for the `/ciclo` workflow.

- **Base:** `main`; the owner squash-merges. Agents never merge.
- **Setup:** `npm ci`
- **Env files:** none for the checks below. Sending real mail through `api/contact.ts` needs `RESEND_API_KEY` and the `CONTACT_*` variables.
- **Run it:** `npm run dev`
- **Checks:** `npm run check`, `npm test`, `npm run build`. No GitHub workflow runs them on a PR, so run all three locally and paste the results in the PR.
- **High-risk zones:** `api/contact.ts` (public endpoint that sends mail) and `.github/workflows/timed-rebuild.yml` (triggers a production deploy).
- **PR:** Conventional Commit title; Vercel posts a preview to review on phone and desktop.
- **After merge:** Vercel deploys `main` to production. No migrations.
