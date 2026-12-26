# SuperVista School OS — Database, RLS & Migration Guide

This document defines the Sprint 2 PostgreSQL foundation implemented in `packages/database` (`@supervista/database`), aligned with `LLD v1.0` Sections 5, 6, 15.1, and 16.

## 1. Role & Privilege Separation

| Role                  | Connection Env Var       | Purpose                                       | `BYPASSRLS`              | Owns Tables |
| --------------------- | ------------------------ | --------------------------------------------- | ------------------------ | ----------- |
| `postgres`            | _(bootstrap only)_       | Local/CI container bootstrap only             | Yes (never used by apps) | No          |
| `supervista_migrator` | `DATABASE_MIGRATION_URL` | One-off schema migrations (`pnpm db:migrate`) | **No**                   | **Yes**     |
| `supervista_app`      | `DATABASE_URL`           | API & Worker runtime connections              | **No**                   | **No**      |

- Runtime services must **never** connect as `postgres` or `supervista_migrator`.
- `supervista_app` has `LOGIN`, `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOINHERIT`, and `NOBYPASSRLS`, with explicit `SELECT`, `INSERT`, `UPDATE`, `DELETE` grants only.
- Protected tables apply both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.

## 2. Transaction-Local Tenant Context

All tenant-owned queries must execute inside `withTenantTransaction(db, context, fn)`:

```ts
await withTenantTransaction(db, { organizationId, schoolId }, async (tx) => {
  return tx.select().from(rlsDemoRecords);
});
```

- `set_config('app.organization_id', ..., true)` and `set_config('app.school_id', ..., true)` use `true` (transaction-local / `SET LOCAL` semantics).
- Settings are automatically cleared on `COMMIT` or `ROLLBACK`, preventing connection-pool context leakage.
- Repositories receive `tx`, never the global `db` pool.
- **Fail-closed guarantee:** When context settings are absent or empty, `NULLIF(current_setting(..., true), '')::uuid` returns `NULL`, so `SELECT` returns zero rows and writes are rejected.

## 3. Composite Integrity + RLS Defense in Depth

Child school-scoped tables include both `organization_id` and `school_id` with a composite foreign key referencing `UNIQUE (organization_id, id)` on the parent school table. This blocks mismatched `(organization_id, school_id)` rows even under application bugs.

## 4. Migration Workflow (SQL-First)

1. Edit Drizzle schema declarations under `packages/database/src/schema/`.
2. Generate SQL migration:
   ```bash
   pnpm db:generate
   ```
3. Review the generated `.sql` file in `packages/database/drizzle/`.
4. For new tenant-owned tables, add a reviewed custom SQL migration:
   ```bash
   pnpm --filter @supervista/database exec drizzle-kit generate --custom --name=<descriptive_name>
   ```
   Include:
   - `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`
   - Explicit `SELECT`, `INSERT`, `UPDATE`, `DELETE` policies (`USING` + `WITH CHECK`)
   - `REVOKE ALL ON TABLE ... FROM PUBLIC`
   - Explicit least-privilege `GRANT SELECT, INSERT, UPDATE, DELETE` to `supervista_app`
5. Build and run migrations as a **one-off job** before shifting traffic (never on API startup):
   ```bash
   pnpm --filter @supervista/database build
   pnpm db:migrate
   ```

## 5. Rollback & Forward-Fix Strategy

- Follow expand-and-contract migrations (`HLD v1.0` Section 14) so older running app tasks remain compatible during rolling deployments.
- Prefer **forward-fix migrations** over destructive down migrations in production.
- Before releasing schema changes, verify forward migration idempotency and mandatory RLS tests in the CI `db-integration` job.

## 6. Local Development Quickstart (Docker Compose)

```powershell
# 1. Start local PostgreSQL 17 (synthetic data only)
docker compose up -d

# 2. Build database package and run migrations
pnpm --filter @supervista/database build
$env:DATABASE_MIGRATION_URL = "postgresql://supervista_migrator:local_dev_migrator_only@127.0.0.1:5432/supervista_dev"
$env:DATABASE_URL = "postgresql://supervista_app:local_dev_app_only@127.0.0.1:5432/supervista_dev"
pnpm db:migrate

# 3. Run mandatory RLS + pool-isolation test suite
pnpm db:test:integration

# 4. Stop PostgreSQL when done (add -v to wipe local synthetic data)
docker compose down
```
