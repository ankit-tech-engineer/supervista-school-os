# SuperVista School OS — Repository Audit (Sprint 0)

- **Audit Date:** 2026-12-25
- **Repository:** `supervista-school-os`
- **Auditor:** Principal Software Architect / Implementation Lead
- **Source of Truth:** `SuperVista_School_OS_PRD_v1.0.pdf`, `SuperVista_School_OS_HLD_v1.0.pdf`, `SuperVista_School_OS_LLD_v1.0.pdf`, and confirmed decisions in the master handoff prompt.

---

## 1. Current Architecture & Workspace Configuration

The repository is an early-stage TypeScript monorepo managed with **pnpm Workspaces** (`pnpm@10.8.1`) and **Turborepo** (`turbo@2.5.0`). It is intentionally scoped to the **Sprint 0 repository baseline** — no Express API server, RabbitMQ worker runtime, Drizzle ORM schemas, PostgreSQL RLS, authentication, billing, or cloud infrastructure have been implemented yet.

### Workspace Projects (`pnpm-workspace.yaml`)

`pnpm-workspace.yaml` includes `apps/*` and `packages/*`. `pnpm list --depth 0 -r` resolves **5 workspace entries** (1 root + 4 packages):

| Workspace Package             | Path                  | Purpose                                              | Has `package.json` |
| ----------------------------- | --------------------- | ---------------------------------------------------- | ------------------ |
| `supervista-school-os` (root) | `.`                   | Monorepo root, shared devDependencies, CI script     | Yes                |
| `@supervista/api`             | `apps/api`            | API scaffold entry point (future Express app)        | Yes                |
| `@supervista/worker`          | `apps/worker`         | Worker scaffold entry point (future RabbitMQ worker) | Yes                |
| `@supervista/contracts`       | `packages/contracts`  | Shared contract types/helpers                        | Yes                |
| `@supervista/test-utils`      | `packages/test-utils` | Shared test utilities                                | Yes                |
| _(unregistered empty dir)_    | `packages/config`     | Empty placeholder directory (ignored by pnpm)        | **No**             |

---

## 2. Existing Repository Structure

```text
supervista-school-os/
├── .github/
│   └── workflows/
│       └── ci.yml
├── apps/
│   ├── api/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   └── index.ts
│   │   └── test/
│   │       └── status.test.ts
│   └── worker/
│       ├── package.json
│       ├── tsconfig.json
│       ├── src/
│       │   └── index.ts
│       └── test/
│           └── status.test.ts
├── docs/
│   ├── architecture/
│   │   └── SPRINT-0-ACCEPTANCE.md
│   └── decisions/
│       └── ADR-0001-toolchain.md
├── packages/
│   ├── config/                      # Empty directory (no package.json or files)
│   ├── contracts/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       └── index.ts
│   └── test-utils/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           └── index.ts
├── scripts/
│   └── clean-root.mjs
├── .gitignore
├── .node-version                    # Currently 22.16.0 (mismatches CI 22.14.0)
├── .npmrc
├── .prettierignore
├── .prettierrc.json
├── eslint.config.js
├── package.json
├── pnpm-lock.yaml                   # Present (2076 lines, lockfileVersion 9.0)
├── pnpm-workspace.yaml
├── README.md
├── tsconfig.base.json
└── turbo.json
```

---

## 3. Completed Work

- Monorepo scaffold with `apps/api`, `apps/worker`, `packages/contracts`, `packages/test-utils`.
- `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.npmrc` (`strict-peer-dependencies=true`, `prefer-frozen-lockfile=true`, `auto-install-peers=true`), and `turbo.json` configured.
- Shared strict TypeScript baseline in `tsconfig.base.json` (`strict`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `forceConsistentCasingInFileNames`).
- ESLint flat config (`eslint.config.js`) with `@typescript-eslint/consistent-type-imports`, `@typescript-eslint/no-explicit-any: error`, and `no-console: warn`.
- Prettier config (`.prettierrc.json`, `.prettierignore`) — **verified passing** (`pnpm format:check` exited `0`).
- Baseline `status.test.ts` Vitest tests present and passing in `apps/api` and `apps/worker`.
- Compiled `dist/index.js` entry points in both `apps/api` and `apps/worker` execute cleanly via Node.js.
- `tsx` executes `apps/api/src/index.ts` cleanly.
- Cross-platform root cleanup script (`scripts/clean-root.mjs`).
- Initial `ci.yml`, `README.md`, `docs/architecture/SPRINT-0-ACCEPTANCE.md`, and `docs/decisions/ADR-0001-toolchain.md`.

---

## 4. Incomplete Work & Baseline Failures

| Area                            | Status                  | Evidence                                                                                                                         |
| ------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Prettier (`pnpm format:check`)  | PASS                    | `All matched files use Prettier code style!` (exit 0)                                                                            |
| ESLint (`pnpm -r lint`)         | PASS WITH WARNING       | Passed (exit 0), but emitted `MODULE_TYPELESS_PACKAGE_JSON` warning 4 times because root `package.json` lacks `"type": "module"` |
| Typecheck (`pnpm -r typecheck`) | PASS (PARTIAL COVERAGE) | Passed (exit 0), but `test/**/*.ts` is excluded from `tsconfig.json` `include`                                                   |
| Unit Tests (`pnpm -r test`)     | **FAIL**                | `packages/contracts` and `packages/test-utils` exit 1: `No test files found`                                                     |
| Build (`pnpm -r build`)         | PASS                    | All 4 workspace packages compiled cleanly to `dist/` (exit 0)                                                                    |
| `turbo run` (inside sandbox)    | ENV-BLOCKED             | Failed to open `C:\Users\akpal\AppData\Roaming\turborepo\config.json` (`os error 5: Access is denied`)                           |
| Git repository                  | **MISSING**             | `git status` reports `fatal: not a git repository`                                                                               |
| GitHub Actions CI               | NOT VERIFIED            | Repo is not initialized/pushed to GitHub; no passing CI run exists                                                               |
| Missing docs/files              | MISSING                 | `CONTRIBUTING.md`, `.env.example`, `docs/implementation/{REPOSITORY_AUDIT,SPRINT_STATUS,DECISIONS}.md`                           |

---

## 5. Findings, Risks & Configuration Issues

### Critical / High

1. **Vitest pipeline fails on `packages/contracts` and `packages/test-utils`**

   - Both packages define `"test": "vitest run"` with zero test files.
   - Do **not** suppress with `--passWithNoTests`.
   - `packages/test-utils` already has a runtime function (`createTestId`).
   - `packages/contracts` currently contains only a TypeScript type (`ServiceHealth`), with no runtime validation/guard or tests.

2. **Git repository not initialized**
   - No `.git` directory exists, meaning lockfile commit, branch protection on `main`, and GitHub Actions verification are not yet possible.

### Medium

3. **Broken `exports` fields in `packages/contracts` and `packages/test-utils`**

   - Both declare `"exports": { "./*": "./src/*.ts" }` while `build` compiles to `dist/*.js` and `dist/*.d.ts`.
   - They lack a root `"."` export and point consumers to raw `.ts` source files that Node.js runtime cannot execute from compiled `dist/` outputs.

4. **Test files are not typechecked**

   - All 4 package `tsconfig.json` files set `"include": ["src/**/*.ts"]`.
   - Running `pnpm typecheck` does not catch TypeScript errors in `test/**/*.ts`.

5. **ESLint v9 End-of-Life (`eslint@9.24.0`)**

   - ESLint v9 reached EOL on **August 6, 2026**, causing the npm deprecation warning.
   - Installed `typescript-eslint@8.29.1` specifies `"peerDependencies": { "eslint": "^8.57.0 || ^9.0.0", "typescript": ">=4.8.4 <5.9.0" }`.
   - Because `.npmrc` enforces `strict-peer-dependencies=true`, upgrading `eslint` alone to v10 **will break installation**.
   - Upgrading to ESLint v10 requires upgrading `eslint`, `@eslint/js`, and `typescript-eslint` together in a network-enabled environment with full lockfile regeneration and lint verification.

6. **Node.js version drift across config files**

   - Local environment: `v22.19.0`
   - `.node-version`: `22.16.0`
   - `.github/workflows/ci.yml`: `22.14.0`
   - `package.json` (`engines.node`): `>=22.14.0`
   - `README.md` / `ADR-0001-toolchain.md`: `22.14.0`

7. **`turbo.json` `typecheck` task ordering**
   - `typecheck` currently sets `"dependsOn": ["^typecheck"]`.
   - Once downstream apps import compiled workspace packages (`./dist/index.d.ts`), `typecheck` should depend on `^build` so declarations exist on clean checkouts.

### Low

8. **`MODULE_TYPELESS_PACKAGE_JSON` warning on `eslint.config.js`**

   - Root `package.json` omits `"type": "module"`, causing Node.js to reparse `eslint.config.js` as ESM on every workspace lint run.

9. **`esbuild` build script ignored (`ignoredBuiltDependencies: [esbuild]`)**

   - Verified that both `vitest` and `tsx` execute cleanly on Windows without running `esbuild`'s postinstall script because `@esbuild/win32-x64@0.25.12` optional binary is present.
   - Keeping `esbuild` ignored reduces supply-chain risk from unnecessary install scripts.

10. **Empty directory `packages/config/`**

    - Exists on disk without a `package.json` or any files. Not loaded by pnpm. Preserved for review rather than silently deleted.

11. **`createTestId` same-millisecond collision risk**

    - `packages/test-utils/src/index.ts` returns `` `${prefix}-${Date.now().toString(36)}` ``. Two calls within the same millisecond return identical IDs. Noted for follow-up hardening (not altered blindly during minimal Sprint 0 fix unless desired).

12. **Document conflict note (HLD vs LLD/Confirmed Prompt)**

    - HLD v1.0 still labels Drizzle ORM as pending confirmation and Shared DB+RLS, RabbitMQ, Redis, AWS ECS Fargate, Next.js+React Native, and pnpm+Turborepo as proposed.
    - LLD v1.0 and the master handoff prompt explicitly confirm all of these choices. Per document authority rules, the confirmed decisions apply; tracked in `docs/implementation/DECISIONS.md`.

13. **Windows/CI hygiene**
    - `clean` script uses `node -e` with dynamic `import('node:fs')` — works cross-platform, including Windows PowerShell.
    - Root `ci` script uses `&&` — executes inside npm/pnpm script shell (`cmd.exe` on Windows, `sh` on Linux), not directly in PowerShell 5.1.
    - `.github/workflows/ci.yml` uses floating major tags (`@v4`); pinning commit SHAs is recommended during security hardening.

---

## 6. Recommended Smallest Safe Correction Plan (Sprint 0)

1. Add `"type": "module"` to root `package.json` to eliminate the ESM config warning.
2. Align `.node-version` to `22.14.0` and update `.github/workflows/ci.yml` to read `node-version-file: '.node-version'`.
3. Update `turbo.json` so `typecheck` depends on `^build`.
4. Fix `exports`, `main`, and `types` fields in `packages/contracts/package.json` and `packages/test-utils/package.json` to point to compiled `dist/` outputs.
5. Add `tsconfig.typecheck.json` (including both `src/**/*.ts` and `test/**/*.ts`, `noEmit: true`) in all 4 workspace packages and point each package's `typecheck` script to it.
6. Add minimal zero-dependency runtime contract exports (`SERVICE_HEALTH_STATUS`, `isServiceHealth`) to `packages/contracts/src/index.ts` and add meaningful Vitest unit tests in `packages/contracts/test/index.test.ts` and `packages/test-utils/test/index.test.ts`.
7. Create `CONTRIBUTING.md`, `.env.example`, `docs/implementation/SPRINT_STATUS.md`, `docs/implementation/DECISIONS.md`, and update `README.md`.
8. Do **not** modify `pnpm-lock.yaml` offline or upgrade ESLint to v10 without co-upgrading `typescript-eslint` + `@eslint/js` in a network-enabled environment. Document this as an explicit follow-up before closing the deprecation item.
9. Run `pnpm format:check`, lint, typecheck, test, build, and `dist/` smoke execution, recording exact verified vs not-verified status.

---

## 7. Sprint 0 Readiness Assessment

- **Current State (pre-fix):** **NOT READY** — blocked by missing tests in `packages/contracts` and `packages/test-utils`, package `exports` misconfiguration, test typecheck gap, Node version drift, missing Sprint 0 documentation, uninitialized Git repo, and unverified GitHub Actions CI.
- **After Sprint 0 local fixes:** Ready for local quality gates + Git initialization, pending:
  1. Network-enabled review/upgrade of ESLint v10 + `typescript-eslint` + `@eslint/js` (if desired to eliminate EOL warning in Sprint 0).
  2. `git init`, commit with `pnpm-lock.yaml`, push to GitHub, branch protection on `main`, and verified green GitHub Actions `quality` job.
