# Tenancy & Tenant Context API Contract (Sprint 4)

Machine-readable OpenAPI 3.0.3 spec: [`docs/api/openapi.json`](openapi.json)  
Source of truth schemas: `packages/contracts/src/tenancy.ts` (`@supervista/contracts`)

## Endpoints (`/api/v1`)

| Method & Path                                           | Auth       | Scope Requirement                                    | Description                                                                                                      |
| ------------------------------------------------------- | ---------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `GET /me/context`                                       | Bearer JWT | Authenticated user                                   | Returns active session context + accessible orgs/schools/branches via recursion-free RLS (`withUserTransaction`) |
| `POST /context/switch`                                  | Bearer JWT | Active membership covering requested scope           | Persists active context on session and returns fresh JWT carrying `oid`/`scid`/`bid` claims                      |
| `GET /organizations/:orgId`                             | Bearer JWT | Active membership in `:orgId`                        | Organization summary                                                                                             |
| `GET /organizations/:orgId/schools`                     | Bearer JWT | Active membership in `:orgId`                        | Schools visible under user's membership scope                                                                    |
| `POST /organizations/:orgId/schools`                    | Bearer JWT | Active `organization`-scoped membership              | Create school (`201` / `403` / `409`)                                                                            |
| `GET /organizations/:orgId/schools/:schoolId/branches`  | Bearer JWT | Active membership covering `:schoolId`               | Branches visible under user's membership scope                                                                   |
| `POST /organizations/:orgId/schools/:schoolId/branches` | Bearer JWT | Active `organization`- or `school`-scoped membership | Create branch (`201` / `403` / `409`)                                                                            |

## Recursion-Free RLS Design

- `memberships` `SELECT` policy checks only `user_id = app.user_id OR organization_id = app.organization_id` (no back-reference to `organizations` → zero recursion).
- `organizations`, `schools`, and `branches` `SELECT` policies allow matching tenant scope **or** an active membership row for `app.user_id`.
- All writes strictly require matching `app.organization_id` (and `app.school_id` / `app.branch_id` where scoped).
- Missing context fails closed (`0` rows on `SELECT`, `42501` on `INSERT`).
- Composite foreign keys (`(organization_id, school_id)` and `(organization_id, school_id, branch_id)`) prevent cross-org data links even under application bugs.

## Frontend Integration (`apps/school-web` — port `3002`)

- Uses `@supervista/contracts` schemas for runtime response validation — zero Drizzle imports.
- Set `NEXT_PUBLIC_USE_API_MOCKS=true` for contract-mocked development, or `false` to connect directly to `http://localhost:3000/api/v1`.
