# MeperFolio

Personal landing page to showcase certifications, work experience, and personal projects.

## Status

In planning (SDD workflow). Content and stack to be defined in the proposal phase.

## Scheduled rebuild

The site is static and fetches the GitHub contributions heatmap at build time, so
`.github/workflows/timed-rebuild.yml` triggers a Vercel production rebuild every
two days (and on manual `workflow_dispatch`). It posts to a Vercel Deploy Hook
stored in the `VERCEL_DEPLOY_HOOK_URL` repository secret; without that secret the
job warns and skips. To enable it:

1. In Vercel, add a Deploy Hook for the project on `main` (Settings → Git → Deploy Hooks).
2. `gh secret set VERCEL_DEPLOY_HOOK_URL --repo meperdev/MeperFolio` and paste the hook URL.

## License

[MIT](./LICENSE)
