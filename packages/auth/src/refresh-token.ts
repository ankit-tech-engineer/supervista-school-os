import { createHash, randomBytes } from 'node:crypto';

export const OPAQUE_TOKEN_BYTES = 32; // 256 bits of CSPRNG entropy

export function generateOpaqueToken(bytes: number = OPAQUE_TOKEN_BYTES): string {
  if (!Number.isInteger(bytes) || bytes < 32) {
    throw new Error('Opaque token length must be an integer of at least 32 bytes.');
  }
  return randomBytes(bytes).toString('base64url');
}

export function hashOpaqueToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}
