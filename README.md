# SuperVista School OS

Multi-tenant school management SaaS by **SuperVista Pvt. Ltd.** This repository is the monorepo foundation for the modular-monolith backend, worker, web, and mobile ecosystem.

## Current baseline (Sprint 4 — Tenant Foundation & School Web UI)

- **Node.js:** `26.15.1` LTS pinned in `.node-version` (minimum `>=26.0.0`).
- **pnpm:** `12.30.1` pinned in `package.json` (`packageManager`) and CI.
- **Orchestration:** pnpm workspaces + Turborepo (`turbo.json`).
- **API (`@supervista/api`):** Express 5 + TypeScript runtime with Zod env validation, `pino` JSON logging with redaction, `x-request-id` correlation IDs, `helmet` + allowlist CORS, centralized error envelope, `/api/v1/health/live` & `/api/v1/health/ready`, and graceful shutdown.
- **Worker (`@supervista/worker`):** Standalone worker runtime shell with Zod env validation, `pino` JSON logging with redaction, heartbeat lifecycle, pluggable health checks, and bounded graceful shutdown.
- **Database (`@supervista/database`):** PostgreSQL 17 + Drizzle ORM + `pg` (`node-postgres`), SQL-first migrations, least-privilege roles (`supervista_migrator` vs `supervista_app` `NOBYPASSRLS`), transaction-local RLS (`withTenantTransaction`), identity tables, and mandatory cross-tenant isolation tests.
- **Auth (`@supervista/auth`):** Argon2id password hashing (`@node-rs/argon2`), `HS256` JWTs (`jose`), opaque refresh tokens (SHA-256 hashed), and HMAC-SHA256 OTP primitives.
- **Contracts (`@supervista/contracts`):** Shared Zod v4 schemas (`ApiErrorEnvelopeSchema`, health & auth DTOs) + native OpenAPI 3.0.3 generation (`docs/api/openapi.json`).
- **TypeScript & Quality:** Strict mode (`src/` + `test/`), ESLint flat config, Prettier, Vitest + Supertest.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) runs frozen install → format check → lint → typecheck → test → build.

## Prerequisites

Install Node.js `26.15.1` LTS and pnpm `12.30.1`:

```bash
npm install -g pnpm@12.30.1
pnpm install --frozen-lockfile
```

Copy `.env.example` to `.env` for local overrides (Node's native `--env-file-if-exists=.env` is used in `dev` scripts). Do not commit `.env` or real secrets.

## Local commands

```bash
# Quality checks & build
pnpm format
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm verify

# Run all available apps together on separate ports (api :3000, worker, future web apps :3001/:3002)
pnpm dev

# Run a subset of apps
node ./scripts/dev-all.mjs api worker

# Run API or Worker individually (dev watch mode)
pnpm --filter @supervista/api dev
pnpm --filter @supervista/worker dev

# Run built outputs
pnpm --filter @supervista/api start
pnpm --filter @supervista/worker start

# Database (local Docker Compose PostgreSQL 17, synthetic data only)
docker compose up -d
pnpm db:migrate
pnpm db:seed:dev   # idempotent local dev seed; refuses to run when NODE_ENV=production
pnpm db:test:integration
pnpm --filter @supervista/api test:integration
```

### Local dev seed accounts (synthetic data only)

`pnpm db:seed:dev` connects using the least-privilege runtime role (`DATABASE_URL`, `supervista_app` / `NOBYPASSRLS`) and seeds `SuperVista Education Group` (`SVPS_MAIN` + branch `NORTH`, and `SVPS_WEST`):

| Role scope                              | Email                       | Default password (override via `DEV_SEED_PASSWORD`) |
| --------------------------------------- | --------------------------- | --------------------------------------------------- |
| Organization admin (`supervista-group`) | `admin@supervista.in`       | `DemoPassword!2026`                                 |
| School admin (`SVPS_MAIN` only)         | `schooladmin@supervista.in` | `DemoPassword!2026`                                 |

### Quick health check probes (with API running)

```bash
curl http://localhost:3000/api/v1/health/live
curl http://localhost:3000/api/v1/health/ready
```

> **Windows PowerShell 5.1:** Run chained commands separately or separated by `;` instead of `&&`. npm/pnpm scripts such as `pnpm verify` execute inside pnpm's script shell and work cross-platform.

## Workspace map

- `apps/api`: Express 5 HTTP API runtime.
- `apps/worker`: Worker runtime shell (RabbitMQ consumers added in later sprints).
- `apps/school-web`: Next.js App Router school workspace (port `3002`, contract-driven via `@supervista/contracts`).
- `packages/auth`: Argon2id, JWT (`jose`), opaque refresh token, and OTP primitives.
- `packages/database`: Drizzle ORM schema, SQL-first migrations, tenant context & RLS helpers.
- `packages/contracts`: Shared Zod transport/error/health schemas and types.
- `packages/test-utils`: Shared test helpers.
- `packages/config`: Empty placeholder directory reserved for future shared config packages (not registered in pnpm yet).

## Documentation

- [Tenancy & Context API Contract](docs/api/TENANCY_AND_CONTEXT.md)
- [Auth & Identity API Contract](docs/api/AUTH_AND_IDENTITY.md)
- [OpenAPI 3.0 Specification](docs/api/openapi.json)
- [Development Strategy (API-First, Parallel)](docs/implementation/DEVELOPMENT_STRATEGY.md)
- [Database, RLS & Migrations Guide](docs/database/RLS_AND_MIGRATIONS.md)
- [Health Probes & Error Envelope](docs/api/HEALTH_AND_ERRORS.md)
- [Repository Audit (Sprint 0)](docs/implementation/REPOSITORY_AUDIT.md)
- [Sprint Status & Roadmap](docs/implementation/SPRINT_STATUS.md)
- [Architectural & Implementation Decisions](docs/implementation/DECISIONS.md)
- [Sprint 0 Acceptance Checklist](docs/architecture/SPRINT-0-ACCEPTANCE.md)
- [ADR-0001: Repository Toolchain](docs/decisions/ADR-0001-toolchain.md)
- [Contributing Guidelines](CONTRIBUTING.md)

## Sprint boundaries

Authorization/RBAC, billing/entitlements, and AWS infrastructure are deliberately deferred to Sprints 5–7 as defined in `LLD v1.0`.

## Required merge gates

Every pull request must pass format, lint, typecheck, tests, and build. Configure branch protection on `main` to require the `quality` GitHub Actions job before merging.
