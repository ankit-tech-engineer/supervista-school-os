# Sprint 0 acceptance checklist

- [x] `pnpm install --frozen-lockfile` succeeds on a clean checkout. (Verified in GitHub Actions `CI #1`, commit `68a6445`, 35s.)
- [x] `pnpm format:check` succeeds.
- [x] `pnpm lint` succeeds with no errors.
- [x] `pnpm typecheck` succeeds.
- [x] `pnpm test` succeeds.
- [x] `pnpm build` succeeds.
- [x] API and worker entry points execute from built `dist/` output.
- [x] GitHub Actions `quality` job succeeds on `main` push (`CI #1`, commit `68a6445`).
- [ ] `main` branch protection requires the `quality` job. (Manual GitHub Settings action.)
- [x] Lockfile is committed and reproducible.

Sprint 0 engineering baseline is complete. Enable `main` branch protection in GitHub Settings before opening feature PRs.
