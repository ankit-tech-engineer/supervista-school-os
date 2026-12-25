# SuperVista School OS — Sprint Status

- **Last Updated:** 2026-12-25
- **Active Sprint:** Sprint 0 — Repo Baseline
- **Sprint 1 Gate:** **LOCKED** (do not start Sprint 1 until Sprint 0 passes all acceptance criteria, including Git initialization and green GitHub Actions CI)

---

## Roadmap Overview (from LLD v1.0 Section 16)

| Sprint | Title                  | Scope                                                                        | Status          |
| ------ | ---------------------- | ---------------------------------------------------------------------------- | --------------- |
| **0**  | Repo baseline          | pnpm/Turbo workspace, TS config, lint, format, test, CI skeleton             | **IN PROGRESS** |
| 1      | Runtime foundation     | Express API, worker shell, env validation, logging, errors, health endpoints | PENDING         |
| 2      | Database foundation    | PostgreSQL, Drizzle, migration pipeline, role/grant model, RLS demo tables   | PENDING         |
| 3      | Identity foundation    | Users, credentials, OTP challenge, sessions, login/refresh/logout            | PENDING         |
| 4      | Tenant foundation      | Organizations, schools, memberships, tenant context and context switching    | PENDING         |
| 5      | Authorization          | Roles, permissions, assignments, policies, audit trail                       | PENDING         |
| 6      | Billing / entitlements | Plans, subscriptions, module entitlements, trial/grace policies              | PENDING         |
| 7      | Cloud foundation       | ECR, ECS Fargate, ALB, RDS, secrets, logs, deployment pipeline               | PENDING         |

---

## Sprint 0 Acceptance Criteria Checklist

| Criterion                                                        | Status                                    | Evidence / Notes                                                                                                                                            |
| ---------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clean dependency installation (`pnpm install --frozen-lockfile`) | NOT VERIFIED                              | `pnpm-lock.yaml` exists from prior install; clean-checkout network install not executed in offline sandbox                                                  |
| pnpm workspace resolution succeeds                               | COMPLETED                                 | `pnpm list --depth 0 -r` resolves root + 4 workspace packages (`@supervista/api`, `@supervista/worker`, `@supervista/contracts`, `@supervista/test-utils`)  |
| Prettier passes (`pnpm format:check`)                            | COMPLETED                                 | Verified in Sprint 0 validation run                                                                                                                         |
| ESLint passes (`pnpm -r lint`)                                   | COMPLETED                                 | Verified with zero errors and zero ESM warnings after adding `"type": "module"` to root `package.json`                                                      |
| TypeScript typecheck passes (`pnpm -r typecheck`)                | COMPLETED                                 | Verified across both `src/**/*.ts` and `test/**/*.ts` via `tsconfig.typecheck.json`                                                                         |
| All required package tests pass (`pnpm -r test`)                 | COMPLETED                                 | Verified across `apps/api`, `apps/worker`, `packages/contracts`, and `packages/test-utils`                                                                  |
| All required packages build (`pnpm -r build`)                    | COMPLETED                                 | Verified all 4 packages build cleanly to `dist/`                                                                                                            |
| Built `dist/` entry points execute                               | COMPLETED                                 | `node apps/api/dist/index.js` and `node apps/worker/dist/index.js` execute cleanly                                                                          |
| `turbo run` orchestration verified locally                       | NOT VERIFIED                              | Sandbox denies access to `%APPDATA%\turborepo\config.json`; run `pnpm ci` directly on local host                                                            |
| ESLint v9 EOL warning resolved                                   | BLOCKED (needs network & lockfile update) | `eslint@9.24.0` reached EOL on 2026-08-06; `typescript-eslint@8.29.1` restricts peer `eslint` to `^8.57.0 \|\| ^9.0.0` with `strict-peer-dependencies=true` |
| Git repository initialized & lockfile committed                  | NOT VERIFIED / PENDING                    | Directory has no `.git` folder yet                                                                                                                          |
| GitHub Actions CI passes (`quality` job)                         | NOT VERIFIED                              | Requires `git init`, push to GitHub, and branch protection on `main`                                                                                        |
| Documentation updated                                            | COMPLETED                                 | `README.md`, `CONTRIBUTING.md`, `.env.example`, `REPOSITORY_AUDIT.md`, `SPRINT_STATUS.md`, `DECISIONS.md`                                                   |
