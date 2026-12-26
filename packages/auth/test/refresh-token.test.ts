import { describe, expect, it } from 'vitest';
import { generateOpaqueToken, hashOpaqueToken } from '../src/refresh-token.js';

describe('Opaque refresh tokens', () => {
  it('generates high-entropy unique tokens and deterministic SHA-256 hex hashes', () => {
    const t1 = generateOpaqueToken();
    const t2 = generateOpaqueToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(43);

    const h1 = hashOpaqueToken(t1);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(hashOpaqueToken(t1)).toBe(h1);
    expect(hashOpaqueToken(t2)).not.toBe(h1);
  });

  it('rejects insecure token sizes below 32 bytes', () => {
    expect(() => generateOpaqueToken(16)).toThrow(/32 bytes/);
  });
});
