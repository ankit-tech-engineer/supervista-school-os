# SuperVista School OS

Multi-tenant school management SaaS by **SuperVista Pvt. Ltd.** This repository is the monorepo foundation for the modular-monolith backend, worker, web, and mobile ecosystem.

## Current baseline (Sprint 1 — Runtime Foundation)

- **Node.js:** `22.14.0` pinned in `.node-version` (minimum `>=22.14.0`).
- **pnpm:** `10.8.1` pinned in `package.json` (`packageManager`) and CI.
- **Orchestration:** pnpm workspaces + Turborepo (`turbo.json`).
- **API (`@supervista/api`):** Express 5 + TypeScript runtime with Zod env validation, `pino` JSON logging with redaction, `x-request-id` correlation IDs, `helmet` + allowlist CORS, centralized error envelope, `/api/v1/health/live` & `/api/v1/health/ready`, and graceful shutdown.
- **Worker (`@supervista/worker`):** Standalone worker runtime shell with Zod env validation, `pino` JSON logging with redaction, heartbeat lifecycle, pluggable health checks, and bounded graceful shutdown.
- **Contracts (`@supervista/contracts`):** Shared Zod schemas (`ApiErrorEnvelopeSchema`, `LivenessResponseSchema`, `ReadinessResponseSchema`).
- **TypeScript & Quality:** Strict mode (`src/` + `test/`), ESLint flat config, Prettier, Vitest + Supertest.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) runs frozen install → format check → lint → typecheck → test → build.

## Prerequisites

Install Node.js `22.14.0` (or newer compatible 22.x) and enable Corepack:

```bash
corepack enable
corepack prepare pnpm@10.8.1 --activate
pnpm install --frozen-lockfile
```

Copy `.env.example` to `.env` for local overrides (Node 22 native `--env-file-if-exists=.env` is used in `dev` scripts). Do not commit `.env` or real secrets.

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
```

### Quick health check probes (with API running)

```bash
curl http://localhost:3000/api/v1/health/live
curl http://localhost:3000/api/v1/health/ready
```

> **Windows PowerShell 5.1:** Run chained commands separately or separated by `;` instead of `&&`. npm/pnpm scripts such as `pnpm verify` execute inside pnpm's script shell and work cross-platform.

## Workspace map

- `apps/api`: Express 5 HTTP API runtime.
- `apps/worker`: Worker runtime shell (RabbitMQ consumers added in later sprints).
- `packages/contracts`: Shared Zod transport/error/health schemas and types.
- `packages/test-utils`: Shared test helpers.
- `packages/config`: Empty placeholder directory reserved for future shared config packages (not registered in pnpm yet).

## Documentation

- [Health Probes & Error Envelope](docs/api/HEALTH_AND_ERRORS.md)
- [Repository Audit (Sprint 0)](docs/implementation/REPOSITORY_AUDIT.md)
- [Sprint Status & Roadmap](docs/implementation/SPRINT_STATUS.md)
- [Architectural & Implementation Decisions](docs/implementation/DECISIONS.md)
- [Sprint 0 Acceptance Checklist](docs/architecture/SPRINT-0-ACCEPTANCE.md)
- [ADR-0001: Repository Toolchain](docs/decisions/ADR-0001-toolchain.md)
- [Contributing Guidelines](CONTRIBUTING.md)

## Sprint boundaries

Database (PostgreSQL/Drizzle/RLS), authentication, tenancy, authorization, billing/entitlements, and AWS infrastructure are deliberately deferred to Sprints 2–7 as defined in `LLD v1.0`.

## Required merge gates

Every pull request must pass format, lint, typecheck, tests, and build. Configure branch protection on `main` to require the `quality` GitHub Actions job before merging.
