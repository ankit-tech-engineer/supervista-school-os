import { describe, expect, it } from 'vitest';
import { API_ERROR_CODES, ApiErrorEnvelopeSchema } from '../src/index.js';

describe('ApiErrorEnvelopeSchema', () => {
  it('accepts a valid LLD error envelope', () => {
    const parsed = ApiErrorEnvelopeSchema.safeParse({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload.',
        requestId: 'req_12345',
        details: [{ field: 'port', message: 'Must be an integer.', code: 'invalid_type' }],
      },
    });

    expect(parsed.success).toBe(true);
    expect(API_ERROR_CODES).toContain('INTERNAL_ERROR');
  });

  it('rejects unknown fields and invalid codes', () => {
    expect(
      ApiErrorEnvelopeSchema.safeParse({
        error: {
          code: 'UNKNOWN_CODE',
          message: 'Oops',
          requestId: 'req_1',
          details: [],
        },
      }).success,
    ).toBe(false);

    expect(
      ApiErrorEnvelopeSchema.safeParse({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Oops',
          requestId: 'req_1',
          details: [],
          stack: 'should never be allowed',
        },
      }).success,
    ).toBe(false);
  });
});
