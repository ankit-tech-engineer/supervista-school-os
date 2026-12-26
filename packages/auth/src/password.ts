import { hash, verify } from '@node-rs/argon2';

// OWASP recommended minimum Argon2id parameters (19 MiB, t=2, p=1).
export const ARGON2ID_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

let cachedDummyHash: string | undefined;

export async function hashPassword(plainPassword: string): Promise<string> {
  if (plainPassword.length === 0) {
    throw new Error('Password must not be empty.');
  }
  return hash(plainPassword, ARGON2ID_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  plainPassword: string,
): Promise<boolean> {
  if (passwordHash.length === 0 || plainPassword.length === 0) {
    return false;
  }
  try {
    return await verify(passwordHash, plainPassword);
  } catch {
    return false;
  }
}

/**
 * Constant-time defense against user-enumeration timing attacks when an account
 * does not exist or has no password credential configured.
 */
export async function verifyDummyPassword(plainPassword: string): Promise<false> {
  if (cachedDummyHash === undefined) {
    cachedDummyHash = await hash('supervista-dummy-timing-guard', ARGON2ID_OPTIONS);
  }
  await verifyPassword(cachedDummyHash, plainPassword);
  return false;
}
