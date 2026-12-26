# Contributing to SuperVista School OS

This repository follows a strict, sprint-gated engineering workflow aligned with `PRD v1.0`, `HLD v1.0`, and `LLD v1.0`.

## Prerequisites

- **Node.js:** `26.15.1` LTS (pinned in `.node-version`; minimum `>=26.0.0`)
- **pnpm:** `12.30.1` (pinned in `package.json` `packageManager` and CI)
- **Git**

```bash
npm install -g pnpm@12.30.1
pnpm install --frozen-lockfile
```

> **Windows note:** If an older Node.js Corepack shim (`C:\Program Files\nodejs\pnpm`) shadows global pnpm 12, disable Corepack (`corepack disable`) or upgrade Node.js to `26.15.1` LTS.

> **Windows PowerShell 5.1 note:** Do not chain interactive shell commands with `&&` or `||` in PowerShell 5.1. Run commands separately or use `;`. Scripts inside `package.json` (like `pnpm verify`) run inside Node/pnpm's script shell and work cross-platform.

## Working Rules

1. Follow the [Development Strategy](docs/implementation/DEVELOPMENT_STRATEGY.md) (API-first, contract-driven, 5-phase workflow) and the approved sprint roadmap in `docs/implementation/SPRINT_STATUS.md`. Do not start features from future sprints until the current sprint passes all acceptance criteria.
2. Never change confirmed technology decisions without an approved Architecture Decision Record (ADR) under `docs/decisions/` and an entry in `docs/implementation/DECISIONS.md`.
3. Never commit secrets, real credentials, `.env` files, or student/personal data.
4. Keep changes minimal, reviewable, and covered by meaningful tests.
5. Do not suppress failing checks (for example, do not use `--passWithNoTests` or disable lint rules without a documented reason).
6. Keep `pnpm-lock.yaml` in sync with every dependency change.

## Required Quality Checks

Run before opening a pull request:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Or run the full pipeline:

```bash
pnpm verify
```

To auto-format modified files:

```bash
pnpm format
```

## Coding & Documentation Conventions

- **Code, identifiers, comments, technical docs, and API docs:** English only.
- **TypeScript:** Strict mode (`tsconfig.base.json`), no `any`, explicit type-only imports (`consistent-type-imports`).
- **Packages:** Library packages under `packages/` must expose compiled `dist/` entry points via `exports`, `main`, and `types`.
- **Tests:** Place unit tests under `test/` in each workspace package. Both `src/` and `test/` are typechecked via `tsconfig.typecheck.json`.

## Pull Request Checklist

- [ ] Scope matches the active sprint only.
- [ ] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` pass.
- [ ] `pnpm-lock.yaml` updated if dependencies changed (`strict-peer-dependencies=true` is enforced).
- [ ] Relevant documentation updated (`docs/implementation/`, `README.md`, or ADRs).
- [ ] GitHub Actions `quality` job is green before merging to `main`.
