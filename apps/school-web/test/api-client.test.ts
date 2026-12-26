import {
  AuthTokenResponseSchema,
  BranchesListResponseSchema,
  MeContextResponseSchema,
  SchoolsListResponseSchema,
  SwitchContextResponseSchema,
} from '@supervista/contracts';
import { describe, expect, it } from 'vitest';
import {
  createMockAuthResponse,
  getMockBranches,
  getMockMeContext,
  getMockSchools,
  mockSwitchContext,
} from '../src/lib/mock-api.js';

describe('school-web contract compliance', () => {
  it('mock responses strictly conform to @supervista/contracts schemas', () => {
    const auth = createMockAuthResponse();
    expect(AuthTokenResponseSchema.safeParse(auth).success).toBe(true);

    const ctx = getMockMeContext();
    expect(MeContextResponseSchema.safeParse(ctx).success).toBe(true);

    const orgId = ctx.organizations[0]?.id ?? '';
    const schoolId = ctx.schools[0]?.id ?? '';

    expect(
      SwitchContextResponseSchema.safeParse(mockSwitchContext({ organizationId: orgId, schoolId }))
        .success,
    ).toBe(true);
    expect(SchoolsListResponseSchema.safeParse(getMockSchools()).success).toBe(true);
    expect(BranchesListResponseSchema.safeParse(getMockBranches(schoolId)).success).toBe(true);
  });
});
