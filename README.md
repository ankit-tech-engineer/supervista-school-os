# SuperVista School OS

Multi-tenant school management SaaS by **SuperVista Pvt. Ltd.** This repository is the monorepo foundation for the modular-monolith backend, worker, web, and mobile ecosystem.

## Sprint 0 baseline

- **Node.js:** `22.14.0` pinned in `.node-version` (minimum `>=22.14.0`).
- **pnpm:** `10.8.1` pinned in `package.json` (`packageManager`) and CI.
- **Orchestration:** pnpm workspaces + Turborepo (`turbo.json`).
- **TypeScript:** Strict mode shared through `tsconfig.base.json`; both `src/` and `test/` are typechecked via `tsconfig.typecheck.json`.
- **Code quality:** ESLint flat config + Prettier.
- **Testing:** Vitest across all workspace packages (`apps/api`, `apps/worker`, `packages/contracts`, `packages/test-utils`).
- **CI:** GitHub Actions workflow (`.github/workflows/ci.yml`) runs frozen install → format check → lint → typecheck → test → build.

## Prerequisites

Install Node.js `22.14.0` (or newer compatible 22.x) and enable Corepack:

```bash
corepack enable
corepack prepare pnpm@10.8.1 --activate
pnpm install --frozen-lockfile
```

Commit `pnpm-lock.yaml`. CI intentionally uses `--frozen-lockfile` and fails if the lockfile is absent or out of sync.

Copy `.env.example` to `.env` when runtime configuration is introduced in Sprint 1+. Do not commit `.env` or real secrets.

## Local commands

```bash
pnpm dev
pnpm format
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm verify
```

> **Windows PowerShell 5.1:** Run chained commands separately or separated by `;` instead of `&&`. npm/pnpm scripts such as `pnpm verify` execute inside pnpm's script shell and work cross-platform.

## Workspace map

- `apps/api`: Express HTTP API scaffold (runtime implemented in Sprint 1).
- `apps/worker`: RabbitMQ worker scaffold (runtime implemented in Sprint 1).
- `packages/contracts`: Shared transport/domain contracts and runtime type guards.
- `packages/test-utils`: Shared test helpers.
- `packages/config`: Empty placeholder directory reserved for future shared config packages (not registered in pnpm yet).

## Documentation

- [Repository Audit (Sprint 0)](docs/implementation/REPOSITORY_AUDIT.md)
- [Sprint Status & Roadmap](docs/implementation/SPRINT_STATUS.md)
- [Architectural & Implementation Decisions](docs/implementation/DECISIONS.md)
- [Sprint 0 Acceptance Checklist](docs/architecture/SPRINT-0-ACCEPTANCE.md)
- [ADR-0001: Repository Toolchain](docs/decisions/ADR-0001-toolchain.md)
- [Contributing Guidelines](CONTRIBUTING.md)

## Sprint boundaries

Sprint 0 establishes repository quality gates only. Express runtime, logging, database, Drizzle ORM, RLS, authentication, tenancy, billing, entitlements, and AWS resources are deferred to later sprints as defined in `LLD v1.0`.

## Required merge gates

Every pull request must pass format, lint, typecheck, tests, and build. Configure branch protection on `main` to require the `quality` GitHub Actions job before merging.
