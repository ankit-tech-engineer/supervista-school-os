import { describe, expect, it } from 'vitest';
import { generateOtpCode, hashOtpCode, verifyOtpCode } from '../src/otp.js';

const pepper = 'test-otp-pepper-with-at-least-32-bytes-entropy!';

describe('OTP helpers', () => {
  it('generates 6-digit numeric OTP codes', () => {
    for (let i = 0; i < 20; i++) {
      expect(generateOtpCode()).toMatch(/^\d{6}$/);
    }
  });

  it('hashes with HMAC-SHA256 pepper and verifies in constant time', () => {
    const code = '042918';
    const expectedHashHex = hashOtpCode({
      code,
      identifier: 'user@school.in',
      purpose: 'login',
      pepper,
    });

    expect(
      verifyOtpCode({
        expectedHashHex,
        candidateCode: code,
        identifier: 'user@school.in',
        purpose: 'login',
        pepper,
      }),
    ).toBe(true);

    expect(
      verifyOtpCode({
        expectedHashHex,
        candidateCode: '042919',
        identifier: 'user@school.in',
        purpose: 'login',
        pepper,
      }),
    ).toBe(false);

    // Cross-identifier / cross-purpose replay fails.
    expect(
      verifyOtpCode({
        expectedHashHex,
        candidateCode: code,
        identifier: 'other@school.in',
        purpose: 'login',
        pepper,
      }),
    ).toBe(false);
    expect(
      verifyOtpCode({
        expectedHashHex,
        candidateCode: code,
        identifier: 'user@school.in',
        purpose: 'reset_password',
        pepper,
      }),
    ).toBe(false);
  });
});
