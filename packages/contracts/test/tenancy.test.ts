import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  CreateBranchRequestSchema,
  CreateSchoolRequestSchema,
  SwitchContextRequestSchema,
} from '../src/index.js';
import { buildOpenApiDocument } from '../src/openapi.js';

describe('Tenancy contract schemas', () => {
  it('validates switch context and school/branch create requests', () => {
    const orgId = randomUUID();
    const schoolId = randomUUID();

    expect(SwitchContextRequestSchema.safeParse({ organizationId: orgId }).success).toBe(true);
    expect(
      SwitchContextRequestSchema.safeParse({ organizationId: orgId, schoolId, branchId: null })
        .success,
    ).toBe(true);
    expect(SwitchContextRequestSchema.safeParse({ organizationId: 'bad' }).success).toBe(false);

    expect(
      CreateSchoolRequestSchema.safeParse({ code: 'DPS_01', name: 'Delhi Public School' }).success,
    ).toBe(true);
    expect(
      CreateSchoolRequestSchema.safeParse({ code: 'bad code!', name: 'Nope', extra: 1 }).success,
    ).toBe(false);

    expect(
      CreateBranchRequestSchema.safeParse({ code: 'MAIN', name: 'Main Campus', isPrimary: true })
        .success,
    ).toBe(true);
  });

  it('includes tenancy endpoints and schemas in OpenAPI 3.0.3 document', () => {
    const doc = buildOpenApiDocument() as {
      paths: Record<string, unknown>;
      components: { schemas: Record<string, unknown> };
    };
    expect(Object.keys(doc.paths)).toContain('/me/context');
    expect(Object.keys(doc.paths)).toContain('/context/switch');
    expect(Object.keys(doc.paths)).toContain('/organizations/{orgId}/schools');
    expect(Object.keys(doc.components.schemas)).toContain('MeContextResponse');
    expect(Object.keys(doc.components.schemas)).toContain('SchoolSummary');
  });
});
