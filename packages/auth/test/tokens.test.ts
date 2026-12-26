import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { signAccessToken, verifyAccessToken } from '../src/tokens.js';

const config = {
  secret: 'test-jwt-secret-with-at-least-32-bytes-entropy!',
  issuer: 'supervista-school-os',
  audience: 'supervista-api',
  ttlSeconds: 900,
};

describe('JWT access tokens', () => {
  it('signs and verifies a valid HS256 access token', async () => {
    const { token, expiresInSeconds } = await signAccessToken(
      { userId: 'user-1', sessionId: 'sess-1' },
      config,
    );
    expect(expiresInSeconds).toBe(900);

    const payload = await verifyAccessToken(token, config);
    expect(payload).toEqual({ userId: 'user-1', sessionId: 'sess-1' });
  });

  it('rejects wrong issuer, audience, secret, and algorithm confusion', async () => {
    const { token } = await signAccessToken({ userId: 'user-1', sessionId: 'sess-1' }, config);

    await expect(verifyAccessToken(token, { ...config, issuer: 'other-issuer' })).rejects.toThrow();
    await expect(verifyAccessToken(token, { ...config, audience: 'other-aud' })).rejects.toThrow();
    await expect(
      verifyAccessToken(token, {
        ...config,
        secret: 'different-secret-with-at-least-32-bytes-entropy!',
      }),
    ).rejects.toThrow();

    const wrongAlg = await new SignJWT({ sid: 'sess-1' })
      .setProtectedHeader({ alg: 'HS512', typ: 'JWT' })
      .setSubject('user-1')
      .setIssuer(config.issuer)
      .setAudience(config.audience)
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode(config.secret));

    await expect(verifyAccessToken(wrongAlg, config)).rejects.toThrow();
  });

  it('rejects secrets shorter than 32 bytes', async () => {
    await expect(
      signAccessToken({ userId: 'u', sessionId: 's' }, { ...config, secret: 'too-short' }),
    ).rejects.toThrow(/32 bytes/);
  });
});
