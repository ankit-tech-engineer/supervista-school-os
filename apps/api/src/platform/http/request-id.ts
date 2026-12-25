import { randomUUID } from 'node:crypto';

const VALID_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{1,128}$/;

export function isValidRequestId(value: string): boolean {
  return VALID_REQUEST_ID_PATTERN.test(value);
}

export function resolveRequestId(incomingHeader: string | string[] | undefined): string {
  const candidate = Array.isArray(incomingHeader) ? incomingHeader[0] : incomingHeader;

  if (typeof candidate === 'string' && isValidRequestId(candidate.trim())) {
    return candidate.trim();
  }

  return `req_${randomUUID()}`;
}
