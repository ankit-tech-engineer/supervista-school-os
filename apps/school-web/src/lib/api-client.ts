import {
  ApiErrorEnvelopeSchema,
  AuthTokenResponseSchema,
  BranchesListResponseSchema,
  BranchSummarySchema,
  LoginRequestSchema,
  MeContextResponseSchema,
  OtpRequestResponseSchema,
  OtpRequestSchema,
  OtpVerifyRequestSchema,
  OtpVerifyResponseSchema,
  SchoolsListResponseSchema,
  SchoolSummarySchema,
  SwitchContextRequestSchema,
  SwitchContextResponseSchema,
  type AuthTokenResponse,
  type BranchesListResponse,
  type BranchSummary,
  type CreateBranchRequest,
  type CreateSchoolRequest,
  type LoginRequest,
  type MeContextResponse,
  type OtpRequest,
  type OtpRequestResponse,
  type OtpVerifyRequest,
  type OtpVerifyResponse,
  type SchoolsListResponse,
  type SchoolSummary,
  type SwitchContextRequest,
  type SwitchContextResponse,
} from '@supervista/contracts';
import type { z } from 'zod';
import { webConfig } from './env';
import {
  createMockAuthResponse,
  createMockBranch,
  createMockOtpRequestResponse,
  createMockOtpVerifyResponse,
  createMockSchool,
  getMockBranches,
  getMockMeContext,
  getMockSchools,
  mockSwitchContext,
} from './mock-api';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly requestId: string | null;

  constructor(options: {
    status: number;
    code: string;
    message: string;
    requestId: string | null;
  }) {
    super(options.message);
    this.name = 'ApiClientError';
    this.status = options.status;
    this.code = options.code;
    this.requestId = options.requestId;
  }
}

let inMemoryAccessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

async function requestJson<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAccessToken !== null && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const response = await fetch(`${webConfig.apiBaseUrl}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const payload: unknown = await response.json().catch(() => null);
  const requestId = response.headers.get('x-request-id');

  if (!response.ok) {
    const parsedError = ApiErrorEnvelopeSchema.safeParse(payload);
    if (parsedError.success) {
      throw new ApiClientError({
        status: response.status,
        code: parsedError.data.error.code,
        message: parsedError.data.error.message,
        requestId: parsedError.data.error.requestId,
      });
    }
    throw new ApiClientError({
      status: response.status,
      code: 'INTERNAL_ERROR',
      message: `Request failed with status ${response.status}.`,
      requestId,
    });
  }

  return schema.parse(payload);
}

export const schoolApiClient = {
  async login(input: LoginRequest): Promise<AuthTokenResponse> {
    const validated = LoginRequestSchema.parse(input);
    const data = webConfig.useMocks
      ? AuthTokenResponseSchema.parse(createMockAuthResponse())
      : await requestJson('/auth/login', AuthTokenResponseSchema, {
          method: 'POST',
          body: JSON.stringify(validated),
        });
    setAccessToken(data.accessToken);
    return data;
  },

  async requestOtp(input: OtpRequest): Promise<OtpRequestResponse> {
    const validated = OtpRequestSchema.parse(input);
    if (webConfig.useMocks) {
      return OtpRequestResponseSchema.parse(createMockOtpRequestResponse());
    }
    return requestJson('/auth/otp/request', OtpRequestResponseSchema, {
      method: 'POST',
      body: JSON.stringify(validated),
    });
  },

  async verifyOtp(input: OtpVerifyRequest): Promise<OtpVerifyResponse> {
    const validated = OtpVerifyRequestSchema.parse(input);
    const data = webConfig.useMocks
      ? OtpVerifyResponseSchema.parse(createMockOtpVerifyResponse())
      : await requestJson('/auth/otp/verify', OtpVerifyResponseSchema, {
          method: 'POST',
          body: JSON.stringify(validated),
        });
    if (data.auth !== undefined) {
      setAccessToken(data.auth.accessToken);
    }
    return data;
  },

  async logout(): Promise<void> {
    if (!webConfig.useMocks) {
      await fetch(`${webConfig.apiBaseUrl}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }).catch(() => undefined);
    }
    setAccessToken(null);
  },

  async getMeContext(): Promise<MeContextResponse> {
    if (webConfig.useMocks) {
      return MeContextResponseSchema.parse(getMockMeContext());
    }
    return requestJson('/me/context', MeContextResponseSchema, { method: 'GET' });
  },

  async switchContext(input: SwitchContextRequest): Promise<SwitchContextResponse> {
    const validated = SwitchContextRequestSchema.parse(input);
    const data = webConfig.useMocks
      ? SwitchContextResponseSchema.parse(mockSwitchContext(validated))
      : await requestJson('/context/switch', SwitchContextResponseSchema, {
          method: 'POST',
          body: JSON.stringify(validated),
        });
    setAccessToken(data.accessToken);
    return data;
  },

  async listSchools(orgId: string): Promise<SchoolsListResponse> {
    if (webConfig.useMocks) {
      return SchoolsListResponseSchema.parse(getMockSchools());
    }
    return requestJson(`/organizations/${orgId}/schools`, SchoolsListResponseSchema, {
      method: 'GET',
    });
  },

  async createSchool(orgId: string, input: CreateSchoolRequest): Promise<SchoolSummary> {
    if (webConfig.useMocks) {
      return SchoolSummarySchema.parse(createMockSchool(orgId, input));
    }
    return requestJson(`/organizations/${orgId}/schools`, SchoolSummarySchema, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async listBranches(orgId: string, schoolId: string): Promise<BranchesListResponse> {
    if (webConfig.useMocks) {
      return BranchesListResponseSchema.parse(getMockBranches(schoolId));
    }
    return requestJson(
      `/organizations/${orgId}/schools/${schoolId}/branches`,
      BranchesListResponseSchema,
      { method: 'GET' },
    );
  },

  async createBranch(
    orgId: string,
    schoolId: string,
    input: CreateBranchRequest,
  ): Promise<BranchSummary> {
    if (webConfig.useMocks) {
      return BranchSummarySchema.parse(createMockBranch(orgId, schoolId, input));
    }
    return requestJson(
      `/organizations/${orgId}/schools/${schoolId}/branches`,
      BranchSummarySchema,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
};
