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
