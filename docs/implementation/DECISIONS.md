# SuperVista School OS — Architectural & Implementation Decisions

- **Last Updated:** 2026-12-25
- **Related ADRs:** [ADR-0001: Repository toolchain](../decisions/ADR-0001-toolchain.md)

---

## 1. Confirmed Technology Decisions (Precedence Over HLD Draft Notes)

> **Conflict resolution note:** `HLD v1.0` still marks Drizzle ORM as pending confirmation and several stack items as proposed. `LLD v1.0` and the master handoff prompt explicitly confirm all items below. Per document authority rules, the confirmed decisions govern implementation.

| Area                    | Confirmed Decision                                             | Status    |
| ----------------------- | -------------------------------------------------------------- | --------- |
| Architecture style      | Modular monolith initially (separate API & worker runtimes)    | Confirmed |
| Frontend                | Next.js (separate Platform Admin & School Web apps)            | Confirmed |
| Backend                 | Node.js + Express.js + TypeScript                              | Confirmed |
| Database                | PostgreSQL                                                     | Confirmed |
| ORM                     | Drizzle ORM                                                    | Confirmed |
| Multi-tenancy           | Shared PostgreSQL database + shared schema                     | Confirmed |
| Tenant isolation        | PostgreSQL Row-Level Security (RLS), transaction-local context | Confirmed |
| Monorepo                | pnpm Workspaces (`pnpm@10.8.1`)                                | Confirmed |
| Build orchestration     | Turborepo (`turbo@2.5.0`)                                      | Confirmed |
| Cache                   | Redis                                                          | Confirmed |
| Message broker          | RabbitMQ                                                       | Confirmed |
| Mobile                  | React Native (Teacher, Parent, Student apps)                   | Confirmed |
| Cloud                   | AWS                                                            | Confirmed |
| Container orchestration | AWS ECS Fargate                                                | Confirmed |
| CI/CD                   | GitHub Actions                                                 | Confirmed |
| Testing                 | Vitest + appropriate integration/E2E tools                     | Confirmed |

---

## 2. Sprint 0 Engineering Decisions

### D-001: Root `package.json` uses `"type": "module"`

- **Decision:** Add `"type": "module"` to root `package.json`.
- **Rationale:** Matches all four workspace packages and eliminates Node.js `MODULE_TYPELESS_PACKAGE_JSON` reparsing warnings when loading `eslint.config.js`.

### D-002: Single Node.js version source of truth (`.node-version` = `22.14.0`)

- **Decision:** Align `.node-version` from `22.16.0` to `22.14.0` and configure `.github/workflows/ci.yml` with `node-version-file: '.node-version'`.
- **Rationale:** Eliminates drift between `.node-version`, `package.json` (`engines.node: >=22.14.0`), `ci.yml`, `README.md`, and `ADR-0001-toolchain.md`.

### D-003: Keep `esbuild` in `ignoredBuiltDependencies`

- **Decision:** Keep `esbuild` listed under `ignoredBuiltDependencies` in `pnpm-workspace.yaml` rather than approving its postinstall script.
- **Rationale:** Verified that `vitest` and `tsx` execute cleanly using the platform-specific optional binary (`@esbuild/win32-x64@0.25.12`) without executing install scripts, reducing supply-chain risk. Revisit only if a target CI/container architecture fails to install the optional binary.

### D-004: Defer ESLint v9 → v10 upgrade to a coordinated lockfile PR

- **Decision:** Do **not** upgrade `eslint` alone to v10 in the offline Sprint 0 environment.
- **Rationale:** ESLint v9 reached EOL on 2026-08-06. However, installed `typescript-eslint@8.29.1` declares `"peerDependencies": { "eslint": "^8.57.0 || ^9.0.0", "typescript": ">=4.8.4 <5.9.0" }`, and `.npmrc` enforces `strict-peer-dependencies=true`. Upgrading requires co-upgrading `eslint`, `@eslint/js`, and a compatible `typescript-eslint` release on a network-enabled environment with full `pnpm-lock.yaml` update and CI verification.

### D-005: Separate `tsconfig.typecheck.json` per workspace package

- **Decision:** Keep `tsconfig.json` scoped to `src/**/*.ts` for `dist/` builds, and add `tsconfig.typecheck.json` (`include: ["src/**/*.ts", "test/**/*.ts"]`, `noEmit: true`) for `typecheck`.
- **Rationale:** Guarantees unit test files are strictly typechecked without polluting compiled `dist/` artifacts.

### D-006: Library packages export compiled `dist/` outputs

- **Decision:** Update `packages/contracts` and `packages/test-utils` `package.json` (`main`, `types`, `exports`) to point to `./dist/index.js` and `./dist/index.d.ts`, and change `turbo.json` `typecheck` `dependsOn` to `["^build"]`.
- **Rationale:** Ensures downstream Node.js runtime apps can import built ESM outputs cleanly without relying on raw `.ts` source paths.

### D-007: Zero-dependency runtime contract guard in `@supervista/contracts`

- **Decision:** Export `SERVICE_HEALTH_STATUS` and `isServiceHealth()` alongside `ServiceHealth` type in `@supervista/contracts`, tested with Vitest.
- **Rationale:** Resolves the empty-test failure without `--passWithNoTests` and without prematurely adding Sprint 1 dependencies (`zod`).

### D-008: Preserve empty `packages/config/` directory pending review

- **Decision:** Leave `packages/config/` untouched and document it in `REPOSITORY_AUDIT.md`.
- **Rationale:** Avoids silently deleting an existing directory before Sprint 1/tooling review determines whether shared config packages will live there (as suggested in LLD v1.0 Section 3).

### D-009: Rename root `ci` script to `verify`

- **Decision:** Rename `"ci"` script in root `package.json` to `"verify"` and update `.github/workflows/ci.yml` and docs to run `pnpm verify`.
- **Rationale:** In pnpm 10, `pnpm ci` is a reserved built-in command (`ERR_PNPM_CI_NOT_IMPLEMENTED`), so it intercepts the script unless invoked as `pnpm run ci`. Renaming to `verify` avoids the collision locally and in GitHub Actions.

### D-010: Express 5 (`5.3.0`) and Zod 4 (`4.6.7`) for Sprint 1 runtime

- **Decision:** Adopt exact-pinned `express@5.3.0`, `@types/express@5.0.6`, and `zod@4.6.7` across `contracts`, `api`, and `worker`.
- **Rationale:** Express 5 natively forwards rejected promises from async route handlers to error middleware, and Zod 4 cleanly supports strict object schemas and ISO datetime validation (`z.iso.datetime()`).

### D-011: `pino` (`10.4.0`) for structured JSON logging with strict redaction

- **Decision:** Use `pino` with explicit redaction paths (`[REDACTED]`) for sensitive fields (`password`, `token`, `accessToken`, `refreshToken`, `secret`, `otp`, `apiKey`, `authorization`, `cookie`, `set-cookie`) and a lightweight custom request-logging middleware.
- **Rationale:** Avoids extra transitive dependencies (`pino-http`) while guaranteeing uniform JSON log shape, ISO timestamps, and zero logging of request bodies or auth headers.

### D-012: Health probes mounted under `/api/v1/health/*`

- **Decision:** Expose `GET /api/v1/health/live` and `GET /api/v1/health/ready` under the `/api/v1` base path (`LLD v1.0` Sections 10 & 10.2).
- **Rationale:** Keeps API routing uniform and versioned; ALB target-group health checks can target `/api/v1/health/ready` directly in Sprint 7.

### D-013: Node 22 native `--env-file-if-exists=.env` instead of `dotenv`

- **Decision:** Use `tsx watch --env-file-if-exists=../../.env` in `dev` scripts rather than adding `dotenv`.
- **Rationale:** Node `>=22.14.0` supports optional `.env` loading natively, keeping runtime dependencies minimal.

### D-014: Fail-closed CORS default & bounded graceful shutdown

- **Decision:** Empty `CORS_ORIGINS` denies cross-origin requests (`origin: false`), `x-request-id` accepts only `/^[a-zA-Z0-9._-]{1,128}$/` (otherwise replaced with `req_<uuid>`), and shutdown flips the readiness draining flag immediately before closing connections within `SHUTDOWN_TIMEOUT_MS`.
- **Rationale:** Safe-by-default security posture and zero-downtime ECS Fargate task draining readiness.

### D-015: Coordinated toolchain upgrade (zero deprecation warnings)

- **Decision:** Upgrade toolchain to latest peer-compatible exact versions: `eslint@10.17.0`, `@eslint/js@10.0.1`, `typescript-eslint@8.77.0`, `globals@17.15.1`, `prettier@3.10.3`, `turbo@2.11.17`, `typescript@6.0.3`, `vitest@5.1.2`, `@types/node@22.20.8`, and `tsx@4.23.16`.
- **Rationale:** Eliminates the `eslint@9.24.0` EOL deprecation warning. `typescript@7.1.2` is intentionally held back because `typescript-eslint@8.77.0` requires `typescript >=4.8.4 <6.1.0`, and `@types/node` stays on `22.x` to match the repository's Node 22 runtime pin (Node `26.15.1` LTS & pnpm `12.30.1` require a separate coordinated runtime/config migration).

### D-016: Extensible multi-app local dev runner (`scripts/dev-all.mjs`)

- **Decision:** Run all available apps concurrently via `pnpm dev` (`node ./scripts/dev-all.mjs`) with explicit non-overlapping ports (`api`: `3000`, `worker`: no HTTP port, future `platform-admin-web`: `3001`, future `school-web`: `3002`), auto-skipping apps not yet created and terminating full process trees on Windows on `SIGINT`/`SIGTERM`.
- **Rationale:** Keeps local multi-app development consistent across sprints without adding extra process-manager dependencies.

### D-017: Migrate repository runtime to Node.js 26 LTS and pnpm 12

- **Decision:** Pin `.node-version` to `26.15.1`, upgrade `@types/node` to `26.6.12`, set `engines.node` to `>=26.0.0`, pin `packageManager` and CI to `pnpm@12.30.1`, move workspace settings (`autoInstallPeers`, `strictPeerDependencies`, `preferFrozenLockfile`) from `.npmrc` to `pnpm-workspace.yaml`, and replace `ignoredBuiltDependencies` with `allowBuilds: { esbuild: false }`.
- **Rationale:** Keeps the monorepo on the current supported Node LTS and pnpm 12 configuration model (`.npmrc` reserved for auth/registry settings only; `allowBuilds` replaces removed pnpm 10 build keys; Corepack is replaced by direct pnpm 12 installation).

### D-018: Use `pg` (`node-postgres`) with Drizzle ORM (`0.45.4`)

- **Decision:** Adopt exact-pinned `pg@8.23.1`, `@types/pg@8.23.1`, `drizzle-orm@0.45.4`, and `drizzle-kit@0.31.11` inside `@supervista/database`.
- **Rationale:** `pg` offers the most predictable AWS RDS Proxy / PgBouncer transaction-pooling behavior, explicit pool bounds for ECS Fargate tasks, and battle-tested Drizzle adapter support.
- **Note on upstream deprecation:** `drizzle-kit@0.31.11` pulls in transitive deprecated packages `@esbuild-kit/core-utils@3.3.2` and `@esbuild-kit/esm-loader@2.6.5` (no direct deprecation in our own dependencies). Re-evaluate when a newer `drizzle-kit` removes `@esbuild-kit/*`.

### D-019: Separate least-privilege migrator and runtime PostgreSQL roles

- **Decision:** Run migrations solely as `supervista_migrator` (owns protected tables, `DATABASE_MIGRATION_URL`) and run API/Worker solely as `supervista_app` (`NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOINHERIT`, `NOBYPASSRLS`, non-owner, `DATABASE_URL`).
- **Rationale:** Guarantees PostgreSQL RLS cannot be accidentally bypassed by normal application credentials (`ENABLE` + `FORCE ROW LEVEL SECURITY`).

### D-020: Use `rls_demo_*` tables in Sprint 2

- **Decision:** Implement `rls_demo_organizations`, `rls_demo_schools`, and `rls_demo_records` in Sprint 2 (`LLD v1.0` Section 16) with composite FKs and explicit per-command RLS policies, deferring production tenancy tables (`organizations`, `schools`, `branches`) to Sprint 4.
- **Rationale:** Validates the complete migration, role/grant, transaction-local context, and pool-isolation pipeline without prematurely locking in Sprint 4 domain fields.

### D-021: Pin PostgreSQL `17-alpine` for local Docker Compose and CI

- **Decision:** Use `postgres:17-alpine` for both `docker-compose.yml` and GitHub Actions `db-integration` service container.
- **Rationale:** Matches conservative AWS RDS PostgreSQL parity while keeping local/CI containers lightweight and reproducible.

### D-022: API-first, contract-driven, parallel development strategy

- **Decision:** Execute all features from Sprint 3 onward using the 5-phase workflow (`Phase A: Requirements & Approved Contract → Phase B: Parallel Backend/Frontend → Phase C: Integration → Phase D: QA → Phase E: Completion`) documented in `docs/implementation/DEVELOPMENT_STRATEGY.md`, using `packages/contracts` as the single source of truth (never exposing Drizzle models directly).
- **Rationale:** Enables safe parallel backend and frontend delivery without integration drift or weakening security-critical backend authorization gates.

### D-023: Zod v4 native OpenAPI 3.0 generation (`z.toJSONSchema`)

- **Decision:** Generate `docs/api/openapi.json` directly from `@supervista/contracts` using Zod v4's built-in `z.toJSONSchema(schema, { target: 'openapi-3.0' })` and enforce drift checks in CI via `pnpm contracts:openapi:check`.
- **Rationale:** Eliminates extra third-party OpenAPI translation dependencies while keeping wire schemas, runtime validation, and API documentation locked together.

### D-024: `@node-rs/argon2` (`2.2.2`) and `jose` (`6.3.1`, `HS256`) in `@supervista/auth`

- **Decision:** Use `@node-rs/argon2` with OWASP minimum Argon2id settings (`19 MiB`, `t=2`, `p=1`) and `jose` with strict `HS256` algorithm allowlist (`>=32`-byte secret, `issuer`, `audience`, `exp`).
- **Rationale:** Prebuilt native binaries avoid `node-gyp` issues across Windows/Linux Alpine, and `HS256` fits the single modular-monolith trust boundary cleanly (revisit asymmetric `EdDSA` if services are extracted later).

### D-025: Dual refresh-token transport with Origin CSRF baseline

- **Decision:** Issue rotating 256-bit opaque refresh tokens (SHA-256 hashed at rest, family reuse revocation) via both `HttpOnly; SameSite=Lax; Path=/api/v1/auth` cookie (web) and JSON body `refreshToken` (mobile). Enforce `Origin` allowlist checks whenever cookie transport is used.
- **Rationale:** Supports both web browsers and React Native mobile clients cleanly from a single API contract.

### D-026: Global identity-plane tables separated from future platform identities

- **Decision:** Keep `users`, `user_profiles`, `user_credentials`, `refresh_sessions`, and `otp_challenges` global (not `organization_id`-scoped) with least-privilege `supervista_app` grants and zero hash exposure, while deferring `platform_users` to separate tables in Sprint 5.
- **Rationale:** A single user identity may belong to multiple schools/organizations (Sprint 4 memberships), while platform and school identities retain separate trust boundaries.

### D-027: Recursion-free membership-discovery RLS using `app.user_id`

- **Decision:** Allow read-only discovery via `withUserTransaction(db, { userId })` with `memberships_select` referencing only `user_id` / `organization_id`, and `organizations`/`schools`/`branches` `SELECT` policies checking `EXISTS` against `memberships` (zero back-reference). All writes strictly require `app.organization_id`.
- **Rationale:** Enables `GET /api/v1/me/context` without ever giving `supervista_app` `BYPASSRLS` or risking infinite RLS policy recursion.

### D-028: Server-side session context + optional JWT tenant claims on `/context/switch`

- **Decision:** Store active org/school/branch on `refresh_sessions` (preserved across refresh rotation) and issue a fresh short-lived access token carrying optional `oid`/`scid`/`bid` claims when switching context. Every sensitive action still verifies active DB memberships.
- **Rationale:** Provides fast context inspection with authoritative server-side verification and zero trust in raw client headers.

### D-029: Table-level `UNIQUE` constraints for composite FK targets

- **Decision:** Declare `unique('...').on(...)` (PostgreSQL `CONSTRAINT ... UNIQUE`) rather than standalone `uniqueIndex(...)` on composite FK parent columns (`schools_org_id_id_uq`, `branches_org_school_id_uq`).
- **Rationale:** Ensures Drizzle generates parent uniqueness inside `CREATE TABLE` before `ALTER TABLE ... FOREIGN KEY`, preventing the ordering failure encountered in Sprint 2.

### D-030: Next.js `apps/school-web` (`:3002`) with lightweight CSS tokens

- **Decision:** Scaffold `apps/school-web` in Sprint 4 using lightweight CSS custom properties, `@supervista/contracts` runtime validation, and mock/live API toggle — deferring a full component library until the `LLD v1.0` Section 18 design-system ADR.
- **Rationale:** Validates the API-first parallel workflow end-to-end without premature UI framework lock-in.

---

## 3. Open Architecture Decisions (Tracked from LLD v1.0 Section 18)

| Decision                        | Current Position                           | Required Action                                                                              | Target Phase            |
| ------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------- | ----------------------- |
| Infrastructure as Code          | Not selected                               | Choose Terraform or AWS CDK; document state, review, and promotion model                     | Before Sprint 7         |
| PostgreSQL driver / pooling     | Not selected                               | Validate `node-postgres` vs `postgres.js` with Drizzle, RDS Proxy, and transaction-local RLS | Before Sprint 2         |
| API contract tooling            | Proposed Zod + OpenAPI                     | Select generator and enforce contract drift checks in CI                                     | Before Sprint 1–2       |
| Frontend component system       | Not finalized                              | Approve design system, accessibility baseline, and app-specific navigation                   | Before Web sprints      |
| RabbitMQ hosting                | Not finalized                              | Choose managed provider vs self-managed topology; validate HA, backups, and DLQ ops          | Before async production |
| Authentication client strategy  | Partly open                                | Specify browser cookie/CSRF model vs mobile refresh-token storage and rotation               | Before Sprint 3         |
| Data residency / DR             | Planning assumption (`ap-south-1`, Mumbai) | Validate region, cross-region recovery, RPO/RTO, and customer commitments                    | Before launch           |
| DPDP Act 2023 compliance review | Pending legal counsel                      | Confirm child data, verifiable guardian consent, retention, export/deletion rules            | Before pilot/launch     |
| ESLint v10 upgrade              | Pending coordinated upgrade                | Upgrade `eslint`, `@eslint/js`, and `typescript-eslint` together with lockfile update        | Sprint 0 follow-up      |
