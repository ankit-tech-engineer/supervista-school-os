import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseTenantContext } from '../src/context.js';

describe('parseTenantContext', () => {
  it('accepts valid organization-only and organization+school UUID contexts', () => {
    const orgId = randomUUID();
    const schoolId = randomUUID();

    expect(parseTenantContext({ organizationId: orgId })).toEqual({ organizationId: orgId });
    expect(parseTenantContext({ organizationId: orgId, schoolId })).toEqual({
      organizationId: orgId,
      schoolId,
    });
  });

  it('rejects missing, empty, malformed UUIDs, and unknown fields', () => {
    expect(() => parseTenantContext({})).toThrow();
    expect(() => parseTenantContext({ organizationId: '' })).toThrow();
    expect(() => parseTenantContext({ organizationId: 'not-a-uuid' })).toThrow();
    expect(() => parseTenantContext({ organizationId: randomUUID(), schoolId: '' })).toThrow();
    expect(() => parseTenantContext({ organizationId: randomUUID(), bypassRls: true })).toThrow();
  });
});
