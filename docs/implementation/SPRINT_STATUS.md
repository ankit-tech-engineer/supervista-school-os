# SuperVista School OS — Sprint Status

- **Last Updated:** 2026-12-25
- **Active Sprint:** Sprint 2 — Database Foundation (**IN PROGRESS** — awaiting manual commit/push & green GitHub Actions `quality` + `db-integration` jobs)
- **Sprint 3 Gate:** **LOCKED** (do not start Sprint 3 until Sprint 2 passes full verification and real-PostgreSQL RLS isolation suite)

---

## Roadmap Overview (from LLD v1.0 Section 16)

| Sprint | Title                  | Scope                                                                        | Status          |
| ------ | ---------------------- | ---------------------------------------------------------------------------- | --------------- |
| 0      | Repo baseline          | pnpm/Turbo workspace, TS config, lint, format, test, CI skeleton             | **COMPLETED**   |
| 1      | Runtime foundation     | Express API, worker shell, env validation, logging, errors, health endpoints | **COMPLETED**   |
| **2**  | Database foundation    | PostgreSQL, Drizzle, migration pipeline, role/grant model, RLS demo tables   | **IN PROGRESS** |
| 3      | Identity foundation    | Users, credentials, OTP challenge, sessions, login/refresh/logout            | PENDING         |
| 4      | Tenant foundation      | Organizations, schools, memberships, tenant context and context switching    | PENDING         |
| 5      | Authorization          | Roles, permissions, assignments, policies, audit trail                       | PENDING         |
| 6      | Billing / entitlements | Plans, subscriptions, module entitlements, trial/grace policies              | PENDING         |
| 7      | Cloud foundation       | ECR, ECS Fargate, ALB, RDS, secrets, logs, deployment pipeline               | PENDING         |

---

## Completed Sprints Summary

- **Sprint 0:** COMPLETED (`CI #1` green on `main`, commit `68a6445`).
- **Sprint 1 & Toolchain Modernization:** COMPLETED (`pnpm verify` & GitHub Actions `CI` green; upgraded to Node `26.15.1` LTS, pnpm `12.30.1`, ESLint `10.17.0`, TypeScript `6.0.3`, Vitest `5.1.2`, Turbo `2.11.17`, Prettier `3.10.3`).

---

## Sprint 2 Acceptance Criteria Checklist

| Criterion                                                          | Status            | Evidence / Notes                                                                          |
| ------------------------------------------------------------------ | ----------------- | ----------------------------------------------------------------------------------------- |
| `@supervista/database` workspace package created                   | COMPLETED         | `drizzle-orm@0.45.4`, `pg@8.23.1`, `@types/pg@8.23.1`, `drizzle-kit@0.31.11`, `zod@4.6.7` |
| Pool & Drizzle client factories (runtime vs migrator)              | COMPLETED         | `src/client.ts`, `src/config.ts` (secret-safe error messages)                             |
| Transaction-local tenant context (`set_config(..., true)`)         | COMPLETED         | `src/context.ts`, `src/transaction.ts`                                                    |
| SQL-first migrations (`0000` DDL + `0001` RLS & grants)            | COMPLETED         | `ENABLE` + `FORCE ROW LEVEL SECURITY`, explicit policies, composite FK                    |
| Least-privilege role bootstrap (`migrator` vs `app` `NOBYPASSRLS`) | COMPLETED         | `infra/docker/postgres/00-init-roles.sh` + CI role bootstrap step                         |
| Local Docker Compose (`postgres:17-alpine`)                        | COMPLETED         | `docker-compose.yml` (synthetic data only, healthcheck)                                   |
| Unit tests pass (`context.test.ts`, `config.test.ts`)              | COMPLETED         | Run inside `pnpm test` with no DB required                                                |
| Mandatory real-PostgreSQL RLS suite (`rls.integration.test.ts`)    | COMPLETED (local) | 7/7 passed against Docker PostgreSQL 17 (`supervista_app` `NOBYPASSRLS`, `42501`/`23503`) |
| Connection-pool reuse (`max: 1`) isolation test                    | COMPLETED (local) | 1/1 passed (`pool-isolation.integration.test.ts` across commit, rollback & bare queries)  |
| Local `pnpm verify` (5 packages, Turbo `2.11.17`)                  | COMPLETED         | Format, lint (5/5), typecheck (6/6), unit tests (47/47), build (5/5) all green            |
| GitHub Actions `quality` + `db-integration` jobs green             | PENDING           | User handles manual `git add` / `git commit` / `git push`                                 |
| Documentation updated                                              | COMPLETED         | `.env.example`, `README.md`, `docs/database/RLS_AND_MIGRATIONS.md`, `DECISIONS.md`        |
