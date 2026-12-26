import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export function generateOtpCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashOtpCode(options: {
  code: string;
  identifier: string;
  purpose: string;
  pepper: string;
}): string {
  if (options.pepper.length < 32) {
    throw new Error('OTP pepper must be at least 32 characters long.');
  }
  const message = `${options.purpose}:${options.identifier}:${options.code}`;
  return createHmac('sha256', options.pepper).update(message, 'utf8').digest('hex');
}

export function verifyOtpCode(options: {
  expectedHashHex: string;
  candidateCode: string;
  identifier: string;
  purpose: string;
  pepper: string;
}): boolean {
  const actualHex = hashOtpCode({
    code: options.candidateCode,
    identifier: options.identifier,
    purpose: options.purpose,
    pepper: options.pepper,
  });

  const expectedBuf = Buffer.from(options.expectedHashHex, 'hex');
  const actualBuf = Buffer.from(actualHex, 'hex');

  if (expectedBuf.length !== actualBuf.length || expectedBuf.length === 0) {
    return false;
  }

  return timingSafeEqual(expectedBuf, actualBuf);
}
