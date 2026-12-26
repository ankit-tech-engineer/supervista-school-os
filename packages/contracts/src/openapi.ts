import { z } from 'zod';
import {
  AuthTokenResponseSchema,
  LoginRequestSchema,
  LogoutRequestSchema,
  LogoutResponseSchema,
  OtpRequestResponseSchema,
  OtpRequestSchema,
  OtpVerifyRequestSchema,
  OtpVerifyResponseSchema,
  RefreshRequestSchema,
  SessionsListResponseSchema,
} from './auth.js';
import { ApiErrorEnvelopeSchema } from './errors.js';
import { LivenessResponseSchema, ReadinessResponseSchema } from './health.js';

function toOpenApiSchema(
  schema: z.ZodType,
  io: 'input' | 'output' = 'output',
): Record<string, unknown> {
  return z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io,
  }) as Record<string, unknown>;
}

function ref(name: string): { $ref: string } {
  return { $ref: `#/components/schemas/${name}` };
}

function jsonContent(schemaName: string) {
  return {
    'application/json': {
      schema: ref(schemaName),
    },
  };
}

export function buildOpenApiDocument(): Record<string, unknown> {
  return {
    openapi: '3.0.3',
    info: {
      title: 'SuperVista School OS API',
      version: '0.1.0',
      description:
        'Contract-driven API specification generated directly from @supervista/contracts Zod v4 schemas.',
    },
    servers: [{ url: '/api/v1', description: 'Versioned REST API base path' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        refreshCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'sv_refresh_token',
        },
      },
      schemas: {
        ApiErrorEnvelope: toOpenApiSchema(ApiErrorEnvelopeSchema),
        LivenessResponse: toOpenApiSchema(LivenessResponseSchema),
        ReadinessResponse: toOpenApiSchema(ReadinessResponseSchema),
        LoginRequest: toOpenApiSchema(LoginRequestSchema, 'input'),
        AuthTokenResponse: toOpenApiSchema(AuthTokenResponseSchema),
        RefreshRequest: toOpenApiSchema(RefreshRequestSchema, 'input'),
        LogoutRequest: toOpenApiSchema(LogoutRequestSchema, 'input'),
        LogoutResponse: toOpenApiSchema(LogoutResponseSchema),
        OtpRequest: toOpenApiSchema(OtpRequestSchema, 'input'),
        OtpRequestResponse: toOpenApiSchema(OtpRequestResponseSchema),
        OtpVerifyRequest: toOpenApiSchema(OtpVerifyRequestSchema, 'input'),
        OtpVerifyResponse: toOpenApiSchema(OtpVerifyResponseSchema),
        SessionsListResponse: toOpenApiSchema(SessionsListResponseSchema),
      },
    },
    paths: {
      '/health/live': {
        get: {
          tags: ['Health'],
          summary: 'Liveness probe',
          responses: {
            '200': {
              description: 'Process is alive',
              content: jsonContent('LivenessResponse'),
            },
          },
        },
      },
      '/health/ready': {
        get: {
          tags: ['Health'],
          summary: 'Readiness probe',
          responses: {
            '200': {
              description: 'Service is ready to receive traffic',
              content: jsonContent('ReadinessResponse'),
            },
            '503': {
              description: 'Service is draining or a dependency check failed',
              content: jsonContent('ReadinessResponse'),
            },
          },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Identity'],
          summary: 'Authenticate with email/phone and password',
          requestBody: { required: true, content: jsonContent('LoginRequest') },
          responses: {
            '200': {
              description: 'Authenticated session created',
              content: jsonContent('AuthTokenResponse'),
            },
            '400': { description: 'Validation error', content: jsonContent('ApiErrorEnvelope') },
            '401': {
              description: 'Invalid credentials',
              content: jsonContent('ApiErrorEnvelope'),
            },
            '429': { description: 'Rate limited', content: jsonContent('ApiErrorEnvelope') },
          },
        },
      },
      '/auth/refresh': {
        post: {
          tags: ['Identity'],
          summary: 'Rotate refresh token and issue a new access token',
          requestBody: { required: false, content: jsonContent('RefreshRequest') },
          responses: {
            '200': {
              description: 'Session rotated',
              content: jsonContent('AuthTokenResponse'),
            },
            '401': {
              description: 'Invalid or reused refresh token (entire family revoked)',
              content: jsonContent('ApiErrorEnvelope'),
            },
            '429': { description: 'Rate limited', content: jsonContent('ApiErrorEnvelope') },
          },
        },
      },
      '/auth/logout': {
        post: {
          tags: ['Identity'],
          summary: 'Revoke the current refresh session',
          requestBody: { required: false, content: jsonContent('LogoutRequest') },
          responses: {
            '200': { description: 'Logged out', content: jsonContent('LogoutResponse') },
          },
        },
      },
      '/auth/logout-all': {
        post: {
          tags: ['Identity'],
          summary: 'Revoke all active sessions for the authenticated user',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': {
              description: 'All sessions revoked',
              content: jsonContent('LogoutResponse'),
            },
            '401': { description: 'Unauthorized', content: jsonContent('ApiErrorEnvelope') },
          },
        },
      },
      '/auth/sessions': {
        get: {
          tags: ['Identity'],
          summary: 'List active sessions for the authenticated user',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': {
              description: 'Active session metadata (no hashes or secrets)',
              content: jsonContent('SessionsListResponse'),
            },
            '401': { description: 'Unauthorized', content: jsonContent('ApiErrorEnvelope') },
          },
        },
      },
      '/auth/otp/request': {
        post: {
          tags: ['Identity'],
          summary: 'Request a one-time verification code (anti-enumeration)',
          requestBody: { required: true, content: jsonContent('OtpRequest') },
          responses: {
            '202': {
              description: 'Generic acceptance response regardless of account existence',
              content: jsonContent('OtpRequestResponse'),
            },
            '400': { description: 'Validation error', content: jsonContent('ApiErrorEnvelope') },
            '429': { description: 'Rate limited', content: jsonContent('ApiErrorEnvelope') },
          },
        },
      },
      '/auth/otp/verify': {
        post: {
          tags: ['Identity'],
          summary: 'Verify a one-time code (single-use, attempt-capped)',
          requestBody: { required: true, content: jsonContent('OtpVerifyRequest') },
          responses: {
            '200': {
              description: 'Code verified (issues auth session when purpose is login)',
              content: jsonContent('OtpVerifyResponse'),
            },
            '400': { description: 'Validation error', content: jsonContent('ApiErrorEnvelope') },
            '401': {
              description: 'Invalid, expired, or exhausted OTP challenge',
              content: jsonContent('ApiErrorEnvelope'),
            },
            '429': { description: 'Rate limited', content: jsonContent('ApiErrorEnvelope') },
          },
        },
      },
    },
  };
}
