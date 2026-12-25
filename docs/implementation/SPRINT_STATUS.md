# SuperVista School OS — Sprint Status

- **Last Updated:** 2026-12-25
- **Active Sprint:** Sprint 1 — Runtime Foundation (**IN PROGRESS** — awaiting manual commit/push & green GitHub Actions CI)
- **Sprint 2 Gate:** **LOCKED** (do not start Sprint 2 until Sprint 1 passes `pnpm verify` and GitHub Actions `quality` job)

---

## Roadmap Overview (from LLD v1.0 Section 16)

| Sprint | Title                  | Scope                                                                        | Status          |
| ------ | ---------------------- | ---------------------------------------------------------------------------- | --------------- |
| 0      | Repo baseline          | pnpm/Turbo workspace, TS config, lint, format, test, CI skeleton             | **COMPLETED**   |
| **1**  | Runtime foundation     | Express API, worker shell, env validation, logging, errors, health endpoints | **IN PROGRESS** |
| 2      | Database foundation    | PostgreSQL, Drizzle, migration pipeline, role/grant model, RLS demo tables   | PENDING         |
| 3      | Identity foundation    | Users, credentials, OTP challenge, sessions, login/refresh/logout            | PENDING         |
| 4      | Tenant foundation      | Organizations, schools, memberships, tenant context and context switching    | PENDING         |
| 5      | Authorization          | Roles, permissions, assignments, policies, audit trail                       | PENDING         |
| 6      | Billing / entitlements | Plans, subscriptions, module entitlements, trial/grace policies              | PENDING         |
| 7      | Cloud foundation       | ECR, ECS Fargate, ALB, RDS, secrets, logs, deployment pipeline               | PENDING         |

---

## Sprint 0 Summary

- Formally **COMPLETED** on `main` (GitHub Actions `CI #1` on commit `68a6445` passed in 35s).
- Deferred follow-up: `eslint@9.24.0` → ESLint v10 coordinated upgrade (`eslint` + `@eslint/js` + compatible `typescript-eslint`).
- Manual GitHub setting: enable `main` branch protection rule requiring `quality` status check.

---

## Sprint 1 Acceptance Criteria Checklist

| Criterion                                              | Status       | Evidence / Notes                                                                         |
| ------------------------------------------------------ | ------------ | ---------------------------------------------------------------------------------------- |
| Shared contracts (`ApiErrorEnvelope`, health schemas)  | COMPLETED    | `packages/contracts/src/{errors,health}.ts`, Zod 4 strict schemas + tests                |
| Express 5 API bootstrap (`app.ts`, `server.ts`)        | COMPLETED    | `apps/api/src/`, security headers (`helmet`), allowlist CORS, body size limit            |
| Environment validation (API & Worker)                  | COMPLETED    | Fail-fast Zod schemas without leaking raw secret values                                  |
| Structured JSON logging & sensitive-field redaction    | COMPLETED    | `pino` with `[REDACTED]` rules; verified via unit tests and live smoke probe             |
| Request correlation IDs (`x-request-id`)               | COMPLETED    | Strict regex validation + `req_<uuid>` fallback; echoed on every response                |
| Centralized error handling (LLD Section 10.1 envelope) | COMPLETED    | `AppError`, `ZodError`, `400`, `404`, `413`, safe `500` (no stack trace to clients)      |
| Health & readiness probes                              | COMPLETED    | `GET /api/v1/health/live` & `GET /api/v1/health/ready` (`200` / `503` on drain/failure)  |
| Graceful shutdown (API & Worker)                       | COMPLETED    | Draining flag, bounded timeout, idempotent shutdown controllers + tests                  |
| Worker runtime shell (`apps/worker`)                   | COMPLETED    | Lifecycle runner, heartbeat timer, pluggable health checks, clean shutdown               |
| Format, lint, typecheck, test, build pass locally      | COMPLETED    | Verified across all 4 packages (16 test files, 41 tests)                                 |
| Live smoke probes verified                             | COMPLETED    | API `/live`, `/ready`, `/unknown` (404) & Worker startup logs verified                   |
| Local `pnpm verify` (Turborepo)                        | NOT VERIFIED | Run `pnpm verify` on local PowerShell host (sandbox blocks Turbo AppData config)         |
| Manual Git commit, push & GitHub Actions `CI` green    | PENDING      | User handles `git add` / `git commit` / `git push`; verify `quality` job green on GitHub |
| Documentation updated                                  | COMPLETED    | `.env.example`, `README.md`, `docs/api/HEALTH_AND_ERRORS.md`, `DECISIONS.md`, this file  |
