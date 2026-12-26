# SuperVista School OS — Development Strategy (API-First, Contract-Driven, Parallel)

- **Effective Date:** 2026-12-26
- **Applies To:** Sprint 3 onward (all backend, web, and mobile features)
- **Related:** [DECISIONS.md](DECISIONS.md) (`D-022`), [SPRINT_STATUS.md](SPRINT_STATUS.md)

---

## 1. Core Principles

1. **Backend APIs are the source of truth** for business logic, validation, authorization, entitlements, and data access.
2. **Contract before integration:** Every feature must have an approved API contract in `packages/contracts` before frontend integration begins.
3. **Parallel development with control:** Frontend development may proceed in parallel against approved contracts and mock responses once Phase A is approved.
4. **No invented shapes:** Frontend and mobile apps must never invent ad-hoc request or response shapes.
5. **Same-cycle integration:** Backend and frontend must be integrated and tested within the same feature cycle whenever both are in scope.
6. **Evidence-based completion:** Every feature must pass relevant unit, API integration, contract, security/permission, component, and E2E tests before being marked complete.
7. **Zero database leakage:** Never expose Drizzle database models or internal column structures directly to frontend/mobile clients.

---

## 2. Five-Phase Feature Workflow

### Phase A — Requirements & Approved Contract (Gate before Phase B)

- Confirm business workflow, user roles, permissions, and tenant scope.
- Define REST endpoints (`/api/v1/...`), HTTP status codes, and pagination/idempotency rules.
- Define strict Zod request/response schemas, shared enums, validation rules, and error codes in `packages/contracts`.
- Document the contract in `docs/api/` (and OpenAPI spec once generated).
- Obtain explicit review/approval before Phase B integration begins.

### Phase B — Parallel Implementation

- **Backend track:** Implement Express routes, controllers, services, repositories, DB migrations, RLS policies, and authorization checks against the approved contract.
- **Frontend track (when scheduled):** Implement Next.js UI screens and typed API client calls using `@supervista/contracts` and mock responses matching the approved contract.

### Phase C — Integration

- Replace mocks with actual backend endpoints.
- Verify request/response compatibility (including error envelopes and correlation IDs).
- Verify authentication, authorization, tenant scoping, and entitlement denials.
- Verify loading, success, empty, and error states.

### Phase D — Quality Assurance

- Unit tests (business rules, services, pure helpers).
- API integration tests (real PostgreSQL, `supervista_app` `NOBYPASSRLS` role).
- Contract tests (response payloads validated strictly against `@supervista/contracts` schemas + OpenAPI drift check when enabled).
- Frontend component tests (for UI features).
- End-to-end user workflow tests (critical flows).
- Security & permission negative tests (cross-tenant, IDOR, unauthorized, rate limits, redaction).

### Phase E — Completion

- Update API/technical documentation and `SPRINT_STATUS.md`.
- Record architectural decisions in `DECISIONS.md`.
- Report verified vs not-verified results honestly.
- **Never** mark a feature complete while critical integration or security tests are failing.

---

## 3. Shared Contract Architecture (`packages/contracts`)

`packages/contracts` is the single shared contract package across backend, worker, web, and mobile workspaces:

- Request schemas (`z.strictObject(...)`)
- Response schemas (`z.strictObject(...)`)
- Shared enums and status constants
- Reusable validation rules (UUIDs, identifiers, pagination, ISO timestamps)
- Standard API error envelope & stable error codes
- Type-safe API definitions / generated OpenAPI artifacts (no Drizzle table types!)

### Dependency Rules

- `packages/contracts` must remain runtime-light (Zod only, no Express, no Drizzle, no `pg`).
- Every sprint plan must explicitly list task dependencies (`Contract -> Backend || Frontend (mocked) -> Integration -> QA -> Docs`).
- Existing sprint gates remain intact (`Sprint 0 -> Sprint 1 -> Sprint 2 -> Sprint 3 -> ...`).
