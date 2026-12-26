import { describe, expect, it } from 'vitest';
import {
  LoginRequestSchema,
  OtpRequestSchema,
  OtpVerifyRequestSchema,
  normalizeIdentifier,
} from '../src/index.js';
import { buildOpenApiDocument } from '../src/openapi.js';

describe('Auth contract schemas', () => {
  it('normalizes email identifiers and accepts E.164 phone numbers', () => {
    expect(normalizeIdentifier('  Admin@School.IN ')).toBe('admin@school.in');
    expect(
      LoginRequestSchema.parse({ identifier: '  Admin@School.IN ', password: 'strongPassword1' })
        .identifier,
    ).toBe('  Admin@School.IN ');
    expect(
      LoginRequestSchema.parse({ identifier: '+919876543210', password: 'strongPassword1' })
        .identifier,
    ).toBe('+919876543210');
  });

  it('rejects invalid identifiers, short passwords, unknown fields, and bad OTP codes', () => {
    expect(
      LoginRequestSchema.safeParse({ identifier: 'invalid', password: 'strongPassword1' }).success,
    ).toBe(false);
    expect(LoginRequestSchema.safeParse({ identifier: 'a@b.com', password: 'short' }).success).toBe(
      false,
    );
    expect(
      LoginRequestSchema.safeParse({
        identifier: 'a@b.com',
        password: 'strongPassword1',
        extra: true,
      }).success,
    ).toBe(false);
    expect(
      OtpRequestSchema.safeParse({ identifier: 'a@b.com', channel: 'carrier_pigeon' }).success,
    ).toBe(false);
    expect(
      OtpVerifyRequestSchema.safeParse({ identifier: 'a@b.com', code: '12ab56' }).success,
    ).toBe(false);
  });

  it('generates a valid OpenAPI 3.0.3 document from Zod v4 schemas', () => {
    const doc = buildOpenApiDocument() as {
      openapi: string;
      paths: Record<string, unknown>;
      components: { schemas: Record<string, unknown> };
    };
    expect(doc.openapi).toBe('3.0.3');
    expect(Object.keys(doc.paths)).toContain('/auth/login');
    expect(Object.keys(doc.paths)).toContain('/auth/otp/verify');
    expect(Object.keys(doc.components.schemas)).toContain('AuthTokenResponse');
    expect(Object.keys(doc.components.schemas)).toContain('ApiErrorEnvelope');
  });
});
