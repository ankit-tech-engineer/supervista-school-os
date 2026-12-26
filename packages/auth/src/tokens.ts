import { SignJWT, jwtVerify } from 'jose';

export const ACCESS_TOKEN_ALGORITHM = 'HS256' as const;

export type AccessTokenConfig = {
  secret: string;
  issuer: string;
  audience: string;
  ttlSeconds: number;
};

export type AccessTokenPayload = {
  userId: string;
  sessionId: string;
};

function encodeSecret(secret: string): Uint8Array {
  if (Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT secret must be at least 32 bytes long.');
  }
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(
  payload: AccessTokenPayload,
  config: AccessTokenConfig,
): Promise<{ token: string; expiresInSeconds: number }> {
  const key = encodeSecret(config.secret);
  const nowSeconds = Math.floor(Date.now() / 1000);

  const token = await new SignJWT({ sid: payload.sessionId })
    .setProtectedHeader({ alg: ACCESS_TOKEN_ALGORITHM, typ: 'JWT' })
    .setSubject(payload.userId)
    .setIssuer(config.issuer)
    .setAudience(config.audience)
    .setIssuedAt(nowSeconds)
    .setExpirationTime(nowSeconds + config.ttlSeconds)
    .sign(key);

  return { token, expiresInSeconds: config.ttlSeconds };
}

export async function verifyAccessToken(
  token: string,
  config: Pick<AccessTokenConfig, 'secret' | 'issuer' | 'audience'>,
): Promise<AccessTokenPayload> {
  const key = encodeSecret(config.secret);

  const { payload } = await jwtVerify(token, key, {
    algorithms: [ACCESS_TOKEN_ALGORITHM],
    issuer: config.issuer,
    audience: config.audience,
  });

  const userId = payload.sub;
  const sessionId = payload['sid'];

  if (typeof userId !== 'string' || userId.length === 0) {
    throw new Error('Access token is missing a valid subject claim.');
  }
  if (typeof sessionId !== 'string' || sessionId.length === 0) {
    throw new Error('Access token is missing a valid session claim.');
  }

  return { userId, sessionId };
}
