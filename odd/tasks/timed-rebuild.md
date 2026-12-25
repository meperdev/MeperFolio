# Timed Rebuild — Refresh Build-Time Contributions Without a Push

Objective: Rebuild the production site automatically every two days so the build-time GitHub contributions heatmap never lags far behind `@meperdev` activity.
Branch: `chore/timed-rebuild` | Delivery strategy: `single-pr` | Test runner: `npm run check && npm test`

## Specs

- **S1** Rebuild the deployed site automatically every two days, not daily: `"Si, pero no diario al menos cada dos dias"`.
- **S2** Trigger the existing Vercel production build through a project Deploy Hook stored as the `VERCEL_DEPLOY_HOOK_URL` GitHub Actions secret, with a manual `workflow_dispatch` entry point; skip without failing when the secret is not configured.
- **S3** Keep the static build, contribution fetch, manual pushes, and site output unchanged; only the rebuild cadence is added.

## Tasks

- [x] **T1** (`S1`–`S3`, route: inline): Add `.github/workflows/timed-rebuild.yml` (schedule `0 9 */2 * *` UTC + `workflow_dispatch`, deploy hook POST guarded by secret presence), pin it in `tests/structure.test.ts`, and document the secret setup. — Commit `b4d1d62`; `astro check` 0 errors/0 warnings/6 pre-existing zod hints; `vitest run` 12 files, 110 tests green; RDD `review-risk` approved and acknowledged (authority burned).

## Log

- **L1** (2026-12-25): `"por que el cuadro de contribuciones no se me actualiza?"` — diagnosed: the heatmap is fetched at build time (`fetchGithubContributions` in `src/lib/page-data.ts`); live site ended `2026-12-20`, GitHub endpoint already had `2026-12-25`, last push was `2026-12-19`, so no rebuild ran since.
- **L2** (2026-12-25): `"Si, pero no diario al menos cada dos dias"` — authorized a scheduled rebuild every two days.
- **L3** (2026-12-25): Implemented `.github/workflows/timed-rebuild.yml` (`cron: '0 9 */2 * *'` = 06:00 Argentina, plus manual `workflow_dispatch`), guarded deploy-hook POST to the `VERCEL_DEPLOY_HOOK_URL` secret, structure test in `tests/structure.test.ts` + `*.yml?raw` declaration in `src/types/raw.d.ts`, setup steps in `README.md`. Verified RED (missing workflow file) → GREEN focused test, then `astro check` (48 files, 0 errors, 0 warnings, 6 pre-existing zod hints) and `vitest run` (12 files, 110 tests). RDD `review-risk` lens approved with no findings; acknowledgement burned authority for target `sha256:76cec6c3…`.
- **L4** (2026-12-25): Next step (human): push/merge `chore/timed-rebuild` to `main`, create a Vercel Deploy Hook for `main`, and run `gh secret set VERCEL_DEPLOY_HOOK_URL --repo meperdev/MeperFolio`.
