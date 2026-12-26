import type {
  ActiveTenantContext,
  AuthTokenResponse,
  BranchesListResponse,
  BranchSummary,
  CreateBranchRequest,
  CreateSchoolRequest,
  MeContextResponse,
  OtpRequestResponse,
  OtpVerifyResponse,
  SchoolsListResponse,
  SchoolSummary,
  SwitchContextRequest,
  SwitchContextResponse,
} from '@supervista/contracts';

const DEMO_USER_ID = '11111111-1111-4111-8111-111111111111';
const DEMO_ORG_ID = '22222222-2222-4222-8222-222222222222';
const DEMO_SCHOOL_ID = '33333333-3333-4333-8333-333333333333';
const DEMO_BRANCH_ID = '44444444-4444-4444-8444-444444444444';

const mockSchools: SchoolSummary[] = [
  {
    id: DEMO_SCHOOL_ID,
    organizationId: DEMO_ORG_ID,
    code: 'SVPS_MAIN',
    name: 'SuperVista Public School',
    status: 'active',
    boardCode: 'CBSE',
    locale: 'en',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
  },
];

const mockBranches: BranchSummary[] = [
  {
    id: DEMO_BRANCH_ID,
    organizationId: DEMO_ORG_ID,
    schoolId: DEMO_SCHOOL_ID,
    code: 'NORTH',
    name: 'North Campus',
    status: 'active',
    isPrimary: true,
  },
];

let mockActiveContext: ActiveTenantContext = {
  organizationId: DEMO_ORG_ID,
  schoolId: DEMO_SCHOOL_ID,
  branchId: DEMO_BRANCH_ID,
};

export function createMockAuthResponse(): AuthTokenResponse {
  return {
    accessToken: 'mock-access-token',
    tokenType: 'Bearer',
    expiresInSeconds: 900,
    user: {
      id: DEMO_USER_ID,
      email: 'admin@supervista.in',
      phone: null,
      displayName: 'Demo Org Admin',
      preferredLocale: 'en',
      status: 'active',
    },
  };
}

export function createMockOtpRequestResponse(): OtpRequestResponse {
  return {
    message: 'If the account is eligible, a verification code has been sent.',
    expiresInSeconds: 300,
  };
}

export function createMockOtpVerifyResponse(): OtpVerifyResponse {
  return {
    verified: true,
    purpose: 'login',
    auth: createMockAuthResponse(),
  };
}

export function getMockMeContext(): MeContextResponse {
  return {
    user: createMockAuthResponse().user,
    activeContext: mockActiveContext,
    memberships: [
      {
        id: '55555555-5555-4555-8555-555555555555',
        userId: DEMO_USER_ID,
        organizationId: DEMO_ORG_ID,
        schoolId: null,
        branchId: null,
        scopeType: 'organization',
        status: 'active',
      },
    ],
    organizations: [
      {
        id: DEMO_ORG_ID,
        slug: 'supervista-group',
        name: 'SuperVista Education Group',
        legalName: 'SuperVista Pvt. Ltd.',
        status: 'active',
        defaultLocale: 'en',
        defaultTimezone: 'Asia/Kolkata',
        defaultCurrency: 'INR',
      },
    ],
    schools: mockSchools,
    branches: mockBranches,
  };
}

export function mockSwitchContext(input: SwitchContextRequest): SwitchContextResponse {
  mockActiveContext = {
    organizationId: input.organizationId,
    schoolId: input.schoolId ?? null,
    branchId: input.branchId ?? null,
  };
  return {
    activeContext: mockActiveContext,
    accessToken: 'mock-access-token-switched',
    tokenType: 'Bearer',
    expiresInSeconds: 900,
  };
}

export function getMockSchools(): SchoolsListResponse {
  return { schools: [...mockSchools] };
}

export function createMockSchool(orgId: string, input: CreateSchoolRequest): SchoolSummary {
  const created: SchoolSummary = {
    id: crypto.randomUUID(),
    organizationId: orgId,
    code: input.code,
    name: input.name,
    status: 'active',
    boardCode: input.boardCode ?? null,
    locale: input.locale ?? 'en',
    timezone: input.timezone ?? 'Asia/Kolkata',
    currency: input.currency ?? 'INR',
  };
  mockSchools.push(created);
  return created;
}

export function getMockBranches(schoolId: string): BranchesListResponse {
  return { branches: mockBranches.filter((b) => b.schoolId === schoolId) };
}

export function createMockBranch(
  orgId: string,
  schoolId: string,
  input: CreateBranchRequest,
): BranchSummary {
  const created: BranchSummary = {
    id: crypto.randomUUID(),
    organizationId: orgId,
    schoolId,
    code: input.code,
    name: input.name,
    status: 'active',
    isPrimary: input.isPrimary ?? false,
  };
  mockBranches.push(created);
  return created;
}
