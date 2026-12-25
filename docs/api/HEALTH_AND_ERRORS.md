# Health Probes, Correlation IDs, and Error Envelope

This document defines the baseline HTTP runtime contracts implemented in Sprint 1 (`LLD v1.0` Sections 10 and 14).

## Base Path

All versioned API endpoints are mounted under `/api/v1`.

## Request Correlation ID (`x-request-id`)

- Every request receives a correlation ID stored in `res.locals.requestId` and echoed in the `x-request-id` response header.
- An incoming `x-request-id` header is reused only if it matches `/^[a-zA-Z0-9._-]{1,128}$/`.
- Missing or invalid values are replaced with a newly generated `req_<uuid>` to prevent log injection.

## Liveness Probe

- **Method & Path:** `GET /api/v1/health/live`
- **Purpose:** Fast process-health check only (never calls external dependencies).
- **Success:** `200 OK`

```json
{
  "status": "ok",
  "service": "supervista-api",
  "version": "0.1.0",
  "timestamp": "2026-12-25T10:00:00.000Z",
  "uptimeSeconds": 12.34
}
```

## Readiness Probe

- **Method & Path:** `GET /api/v1/health/ready`
- **Purpose:** Indicates whether the service is ready to receive traffic. Returns `503` immediately while draining for shutdown or when any registered readiness check fails/times out. Never exposes credentials, hostnames, or raw error stacks.
- **Responses:** `200 OK` (`status: "ready"`) or `503 Service Unavailable` (`status: "not_ready"`).

```json
{
  "status": "ready",
  "service": "supervista-api",
  "timestamp": "2026-12-25T10:00:00.000Z",
  "checks": [
    {
      "name": "process",
      "status": "ok"
    }
  ]
}
```

## Standard Error Envelope

All errors follow `ApiErrorEnvelopeSchema` from `@supervista/contracts`:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Route GET /api/v1/unknown was not found.",
    "requestId": "req_...",
    "details": []
  }
}
```

### Supported Error Codes (Sprint 1)

| Code                  | Typical HTTP Status | Description                                         |
| --------------------- | ------------------- | --------------------------------------------------- |
| `BAD_REQUEST`         | `400`               | Malformed request or JSON body                      |
| `VALIDATION_ERROR`    | `400`               | Zod schema validation failure                       |
| `NOT_FOUND`           | `404`               | Route not found                                     |
| `METHOD_NOT_ALLOWED`  | `405`               | Reserved for unsupported methods                    |
| `PAYLOAD_TOO_LARGE`   | `413`               | Request body exceeded `REQUEST_BODY_LIMIT`          |
| `SERVICE_UNAVAILABLE` | `503`               | Reserved for unavailable dependencies               |
| `INTERNAL_ERROR`      | `500`               | Unexpected server error (stack trace never exposed) |
