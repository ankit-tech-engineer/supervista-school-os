# ADR-0001: Repository toolchain

- Status: Accepted for Sprint 0 baseline
- Date: 2026-12-25

## Context

The product requires a shared TypeScript codebase with repeatable local development, workspace dependency management and CI quality gates.

## Decision

Use pnpm workspaces, Turborepo, Node.js 22.14.0 baseline, TypeScript strict mode, ESLint flat config, Prettier and Vitest. Pin pnpm through the root `packageManager` field and CI workflow.

## Consequences

- Dependency versions are exact in package manifests.
- A committed lockfile is mandatory for CI.
- Workspace packages remain private until an explicit publishing need exists.
- Database and cloud infrastructure are intentionally excluded from Sprint 0.
