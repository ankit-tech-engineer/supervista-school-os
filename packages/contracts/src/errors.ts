import { z } from 'zod';

export const API_ERROR_CODES = [
  'BAD_REQUEST',
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'INVALID_CREDENTIALS',
  'INVALID_REFRESH_TOKEN',
  'OTP_INVALID_OR_EXPIRED',
  'ACCOUNT_LOCKED',
  'FORBIDDEN',
  'TENANT_SCOPE_REQUIRED',
  'TENANT_CONTEXT_INVALID',
  'NOT_FOUND',
  'METHOD_NOT_ALLOWED',
  'CONFLICT',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;

export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);

export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorDetailSchema = z.strictObject({
  field: z.string().min(1).optional(),
  message: z.string().min(1),
  code: z.string().min(1).optional(),
});

export type ApiErrorDetail = z.infer<typeof ApiErrorDetailSchema>;

export const ApiErrorBodySchema = z.strictObject({
  code: ApiErrorCodeSchema,
  message: z.string().min(1),
  requestId: z.string().min(1),
  details: z.array(ApiErrorDetailSchema),
});

export const ApiErrorEnvelopeSchema = z.strictObject({
  error: ApiErrorBodySchema,
});

export type ApiErrorEnvelope = z.infer<typeof ApiErrorEnvelopeSchema>;
