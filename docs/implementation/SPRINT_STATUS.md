# SuperVista School OS — Sprint Status

- **Last Updated:** 2026-12-26
- **Active Sprint:** Sprint 4 — Tenant Foundation + Parallel School Web UI (**IN PROGRESS** — local DB integration, dev seed, and live Chrome E2E flow passed; awaiting manual commit/push & green GitHub Actions)
- **Sprint 5 Gate:** **LOCKED** (do not start Sprint 5 until Sprint 4 CI `quality` + `db-integration` are confirmed green)

---

## Roadmap Overview (from LLD v1.0 Section 16)

| Sprint | Title                  | Scope                                                                        | Status          |
| ------ | ---------------------- | ---------------------------------------------------------------------------- | --------------- |
| 0      | Repo baseline          | pnpm/Turbo workspace, TS config, lint, format, test, CI skeleton             | **COMPLETED**   |
| 1      | Runtime foundation     | Express API, worker shell, env validation, logging, errors, health endpoints | **COMPLETED**   |
| 2      | Database foundation    | PostgreSQL, Drizzle, migration pipeline, role/grant model, RLS demo tables   | **COMPLETED**   |
| 3      | Identity foundation    | Users, credentials, OTP challenge, sessions, login/refresh/logout, OpenAPI   | **COMPLETED**   |
| **4**  | Tenant foundation      | Organizations, schools, branches, memberships, context switch, `school-web`  | **IN PROGRESS** |
| 5      | Authorization          | Roles, permissions, assignments, policies, audit trail                       | PENDING         |
| 6      | Billing / entitlements | Plans, subscriptions, module entitlements, trial/grace policies              | PENDING         |
| 7      | Cloud foundation       | ECR, ECS Fargate, ALB, RDS, secrets, logs, deployment pipeline               | PENDING         |

---

## Completed Sprints Summary

- **Sprint 0:** COMPLETED (`CI #1` green on `main`, commit `68a6445`).
- **Sprint 1 & Toolchain:** COMPLETED (`CI #4` green on `main`, commit `ac5d42d`, Node 26 + pnpm 12).
- **Sprint 2:** COMPLETED (`CI #5` green on `main`, commit `e0e130f`, 46s).
- **Sprint 3:** COMPLETED (`CI #6` green on `main`, commit `68fb836`, 52s — 74/74 tests green locally & CI).

---

## Sprint 4 Acceptance Criteria Checklist

| Criterion                                                            | Status    | Evidence / Notes                                                                                                                         |
| -------------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Phase A: Tenancy DTOs, error codes & OpenAPI 3.0.3 spec              | COMPLETED | `packages/contracts/src/tenancy.ts`, `docs/api/openapi.json`                                                                             |
| Phase B: JWT optional tenant claims (`oid`, `scid`, `bid`)           | COMPLETED | `packages/auth/src/tokens.ts`                                                                                                            |
| Phase B: Tenancy schema, composite FKs & recursion-free RLS          | COMPLETED | `0004_furry_calypso.sql`, `0005_tenancy_rls_and_grants.sql`                                                                              |
| Phase B: API tenancy module & `requireTenantContext` middleware      | COMPLETED | `/me/context`, `/context/switch`, `/organizations/:orgId/schools/.../branches`                                                           |
| Phase B: Next.js `apps/school-web` (`:3002`) with mock/live toggle   | COMPLETED | Login, OTP, Context Switcher, Schools & Branches views (zero Drizzle imports)                                                            |
| Phase D: Unit, contract & Next.js build checks                       | COMPLETED | 7/7 packages lint/typecheck/build (`next build` 7 routes), `api` 11/11 files (30/30 tests) incl. `seed-dev.test.ts`                      |
| Phase D: Safe idempotent local dev seed (`pnpm db:seed:dev`)         | COMPLETED | Refuses `NODE_ENV=production`; run twice as `supervista_app` (`created: 0` on 2nd run)                                                   |
| Phase D: Real-PostgreSQL RLS + cross-tenant + worker isolation tests | COMPLETED | `@supervista/database` 8/8 PASS, `@supervista/api` 8/8 PASS (`tenancy.db.integration` + `identity.api.db`)                               |
| Phase D: Live Chrome E2E UI test against real API + PostgreSQL       | COMPLETED | Login, context switch, schools/branches CRUD, sign out, OTP + `Change email/phone` fix, school-admin scoping; 0 CORS/hydration/JS errors |
| Phase E: Docs updated                                                | COMPLETED | `TENANCY_AND_CONTEXT.md`, `.env.example`, `README.md`, `DECISIONS.md`, this file                                                         |
| GitHub Actions `quality` + `db-integration` green                    | PENDING   | User handles manual `git add` / `git commit` / `git push`                                                                                |
