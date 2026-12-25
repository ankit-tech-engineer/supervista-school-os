# Sprint 0 acceptance checklist

- [ ] `pnpm install --frozen-lockfile` succeeds on a clean checkout.
- [ ] `pnpm format:check` succeeds.
- [ ] `pnpm lint` succeeds with no errors.
- [ ] `pnpm typecheck` succeeds.
- [ ] `pnpm test` succeeds.
- [ ] `pnpm build` succeeds.
- [ ] API and worker entry points execute from built `dist/` output.
- [ ] GitHub Actions `quality` job succeeds on pull request and main push.
- [ ] `main` branch protection requires the `quality` job.
- [ ] Lockfile is committed and reproducible.

Do not mark Sprint 0 complete until all checks above have been demonstrated in a network-enabled clean environment.
