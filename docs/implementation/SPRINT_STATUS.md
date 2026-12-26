# SuperVista School OS — Sprint Status

- **Last Updated:** 2026-12-26
- **Active Sprint:** Sprint 3 — Identity Foundation (**IN PROGRESS** — awaiting local DB integration run, manual commit/push & green GitHub Actions `quality` + `db-integration` jobs)
- **Sprint 4 Gate:** **LOCKED** (do not start Sprint 4 until Sprint 3 passes all unit, contract, and real-PostgreSQL integration tests)

---

## Roadmap Overview (from LLD v1.0 Section 16)

| Sprint | Title                  | Scope                                                                        | Status          |
| ------ | ---------------------- | ---------------------------------------------------------------------------- | --------------- |
| 0      | Repo baseline          | pnpm/Turbo workspace, TS config, lint, format, test, CI skeleton             | **COMPLETED**   |
| 1      | Runtime foundation     | Express API, worker shell, env validation, logging, errors, health endpoints | **COMPLETED**   |
| 2      | Database foundation    | PostgreSQL, Drizzle, migration pipeline, role/grant model, RLS demo tables   | **COMPLETED**   |
| **3**  | Identity foundation    | Users, credentials, OTP challenge, sessions, login/refresh/logout, OpenAPI   | **IN PROGRESS** |
| 4      | Tenant foundation      | Organizations, schools, memberships, tenant context and context switching    | PENDING         |
| 5      | Authorization          | Roles, permissions, assignments, policies, audit trail                       | PENDING         |
| 6      | Billing / entitlements | Plans, subscriptions, module entitlements, trial/grace policies              | PENDING         |
| 7      | Cloud foundation       | ECR, ECS Fargate, ALB, RDS, secrets, logs, deployment pipeline               | PENDING         |

---

## Sprint 3 Acceptance Criteria Checklist

| Criterion                                                         | Status            | Evidence / Notes                                                                             |
| ----------------------------------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| Phase A: Shared auth DTOs & error codes (`@supervista/contracts`) | COMPLETED         | `packages/contracts/src/auth.ts`, `errors.ts`                                                |
| Phase A: OpenAPI 3.0.3 spec generated from Zod v4 + drift check   | COMPLETED         | `docs/api/openapi.json` via `z.toJSONSchema()`, `pnpm contracts:openapi:check`               |
| Phase B: `@supervista/auth` crypto primitives                     | COMPLETED         | Argon2id (`@node-rs/argon2`), `HS256` JWT (`jose`), opaque refresh tokens, HMAC-SHA256 OTPs  |
| Phase B: Identity DB schema & SQL migrations (`0002`, `0003`)     | COMPLETED         | `users`, `user_profiles`, `user_credentials`, `refresh_sessions`, `otp_challenges` + grants  |
| Phase B: API identity module, `requireAuth`, rate limiter         | COMPLETED         | Dual refresh transport, anti-enumeration, lockout, family reuse revocation, redaction        |
| Phase D: Unit & contract tests across all 6 packages              | COMPLETED         | 24/24 files, 62/62 tests passed via Turbo `pnpm verify`                                      |
| Phase D: Real-PostgreSQL RLS + Identity integration tests         | COMPLETED (local) | `db:migrate` x2 idempotent; RLS 8/8 + Identity API 4/4 passed on Docker PG 17 (74/74 total!) |
| Phase D: OpenAPI 3.0.3 drift check                                | COMPLETED         | `pnpm contracts:openapi:check` passed (`OpenAPI artifact is up to date.`)                    |
| Phase E: Docs & CI updated                                        | COMPLETED         | `AUTH_AND_IDENTITY.md`, `.env.example`, `README.md`, `DECISIONS.md`, `ci.yml`                |
| GitHub Actions `quality` + `db-integration` green                 | PENDING           | User handles manual `git add` / `git commit` / `git push`                                    |
