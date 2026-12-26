# Authentication & Identity API Contract (Sprint 3)

Machine-readable OpenAPI 3.0.3 spec: [`docs/api/openapi.json`](openapi.json)  
Source of truth schemas: `packages/contracts/src/auth.ts` (`@supervista/contracts`)  
Drift check command: `pnpm contracts:openapi:check`

## Endpoints (`/api/v1/auth`)

| Method & Path            | Auth                   | Rate Limit (15 min)  | Description                                              |
| ------------------------ | ---------------------- | -------------------- | -------------------------------------------------------- |
| `POST /auth/login`       | Public                 | 10 / IP & identifier | Authenticate with email/phone + Argon2id password        |
| `POST /auth/refresh`     | Refresh cookie or body | 30 / IP              | Rotate refresh token (reuse revokes entire token family) |
| `POST /auth/logout`      | Refresh cookie or body | —                    | Revoke current refresh session & clear cookie            |
| `POST /auth/logout-all`  | Bearer JWT             | —                    | Revoke all active sessions for current user              |
| `GET /auth/sessions`     | Bearer JWT             | —                    | List active session metadata (no hashes/secrets)         |
| `POST /auth/otp/request` | Public                 | 5 / IP & identifier  | Generic `202` anti-enumeration OTP request               |
| `POST /auth/otp/verify`  | Public                 | 10 / IP & identifier | Single-use, attempt-capped 6-digit OTP verification      |

## Security Highlights

- **Password hashing:** Argon2id (`19 MiB`, `t=2`, `p=1`) via `@node-rs/argon2`; constant-time dummy verify guards against timing-based user enumeration.
- **Access tokens:** Short-lived `HS256` JWTs (`15m` default) signed/verified via `jose` with strict `algorithms: ['HS256']`, `issuer`, `audience`, and `exp`.
- **Refresh tokens:** 256-bit CSPRNG opaque tokens stored strictly as SHA-256 hex hashes. Dual transport: `HttpOnly; SameSite=Lax; Path=/api/v1/auth` cookie (web, with `Secure` in prod and `Origin` allowlist check) + JSON body `refreshToken` (mobile).
- **Reuse detection:** Replaying any previously rotated/revoked refresh token immediately revokes the entire `token_family_id`.
- **OTP challenges:** 6-digit CSPRNG codes stored strictly as HMAC-SHA256 using `AUTH_OTP_PEPPER`, verified with `crypto.timingSafeEqual`, max 5 attempts, short TTL (`5m` default).
- **Account lockout:** Temporary lock (`15m` default) after 5 consecutive failed logins.
- **Trust boundary:** `users`, `user_profiles`, `user_credentials`, `refresh_sessions`, and `otp_challenges` are global identity-plane tables protected by least-privilege `supervista_app` grants. Platform admin identities (`platform_users`) will live separately (Sprint 5).

## Frontend Integration Note

Per [DEVELOPMENT_STRATEGY.md](../implementation/DEVELOPMENT_STRATEGY.md), web and mobile clients must consume `@supervista/contracts` schemas/types and [`openapi.json`](openapi.json) directly — never Drizzle database types.
