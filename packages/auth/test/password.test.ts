import { describe, expect, it } from 'vitest';
import { hashPassword, verifyDummyPassword, verifyPassword } from '../src/password.js';

describe('Argon2id password hashing', () => {
  it('hashes and verifies matching passwords and rejects wrong ones', async () => {
    const hash = await hashPassword('StrongP@ssword!2026');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'StrongP@ssword!2026')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPassword')).toBe(false);
  });

  it('produces unique salted hashes and safely returns false on dummy verify', async () => {
    const h1 = await hashPassword('SamePassword123');
    const h2 = await hashPassword('SamePassword123');
    expect(h1).not.toBe(h2);
    expect(await verifyPassword('invalid-hash', 'SamePassword123')).toBe(false);
    expect(await verifyDummyPassword('any-password')).toBe(false);
  });
});
