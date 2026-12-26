import { randomUUID } from 'node:crypto';
import type { MembershipSummary } from '@supervista/contracts';
import { describe, expect, it } from 'vitest';
import { membershipCoversScope } from '../tenancy.service.js';

describe('membershipCoversScope', () => {
  const userId = randomUUID();
  const orgA = randomUUID();
  const orgB = randomUUID();
  const schoolA1 = randomUUID();
  const schoolA2 = randomUUID();
  const branchA1 = randomUUID();
  const branchA2 = randomUUID();

  it('allows org-scoped active membership across any school/branch in the same org only', () => {
    const m: MembershipSummary = {
      id: randomUUID(),
      userId,
      organizationId: orgA,
      schoolId: null,
      branchId: null,
      scopeType: 'organization',
      status: 'active',
    };

    expect(membershipCoversScope(m, orgA, null, null)).toBe(true);
    expect(membershipCoversScope(m, orgA, schoolA1, null)).toBe(true);
    expect(membershipCoversScope(m, orgA, schoolA1, branchA1)).toBe(true);
    expect(membershipCoversScope(m, orgB, null, null)).toBe(false);
    expect(membershipCoversScope({ ...m, status: 'suspended' }, orgA, null, null)).toBe(false);
  });

  it('restricts school-scoped and branch-scoped memberships strictly', () => {
    const schoolMembership: MembershipSummary = {
      id: randomUUID(),
      userId,
      organizationId: orgA,
      schoolId: schoolA1,
      branchId: null,
      scopeType: 'school',
      status: 'active',
    };
    expect(membershipCoversScope(schoolMembership, orgA, null, null)).toBe(false);
    expect(membershipCoversScope(schoolMembership, orgA, schoolA1, null)).toBe(true);
    expect(membershipCoversScope(schoolMembership, orgA, schoolA1, branchA1)).toBe(true);
    expect(membershipCoversScope(schoolMembership, orgA, schoolA2, null)).toBe(false);

    const branchMembership: MembershipSummary = {
      id: randomUUID(),
      userId,
      organizationId: orgA,
      schoolId: schoolA1,
      branchId: branchA1,
      scopeType: 'branch',
      status: 'active',
    };
    expect(membershipCoversScope(branchMembership, orgA, schoolA1, null)).toBe(false);
    expect(membershipCoversScope(branchMembership, orgA, schoolA1, branchA1)).toBe(true);
    expect(membershipCoversScope(branchMembership, orgA, schoolA1, branchA2)).toBe(false);
  });
});
