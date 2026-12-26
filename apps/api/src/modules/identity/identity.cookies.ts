export const REFRESH_COOKIE_NAME = 'sv_refresh_token';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';

export function parseCookieHeader(header: string | undefined, name: string): string | undefined {
  if (header === undefined || header.length === 0) {
    return undefined;
  }

  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      const rawValue = part.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return undefined;
      }
    }
  }

  return undefined;
}

export function serializeRefreshCookie(
  token: string,
  options: { maxAgeSeconds: number; secure: boolean },
): string {
  const parts = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    `Path=${REFRESH_COOKIE_PATH}`,
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`,
  ];
  if (options.secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function serializeClearRefreshCookie(options: { secure: boolean }): string {
  return serializeRefreshCookie('', { maxAgeSeconds: 0, secure: options.secure });
}
