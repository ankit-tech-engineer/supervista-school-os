# Sprint 0 acceptance checklist

- [ ] `pnpm install --frozen-lockfile` succeeds on a clean checkout.
- [x] `pnpm format:check` succeeds.
- [x] `pnpm lint` succeeds with no errors.
- [x] `pnpm typecheck` succeeds.
- [x] `pnpm test` succeeds.
- [x] `pnpm build` succeeds.
- [x] API and worker entry points execute from built `dist/` output.
- [ ] GitHub Actions `quality` job succeeds on pull request and main push.
- [ ] `main` branch protection requires the `quality` job.
- [ ] Lockfile is committed and reproducible. (Committed locally on `main`; push & clean-checkout verification pending.)

Do not mark Sprint 0 complete until all checks above have been demonstrated in a network-enabled clean environment.
