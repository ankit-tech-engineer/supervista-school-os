import { z } from 'zod';

export const OTP_CHANNELS = ['email', 'sms'] as const;
export const OtpChannelSchema = z.enum(OTP_CHANNELS);
export type OtpChannel = z.infer<typeof OtpChannelSchema>;

export const OTP_PURPOSES = ['login', 'verify_email', 'verify_phone', 'reset_password'] as const;
export const OtpPurposeSchema = z.enum(OTP_PURPOSES);
export type OtpPurpose = z.infer<typeof OtpPurposeSchema>;

export const USER_STATUSES = ['active', 'invited', 'locked', 'disabled'] as const;
export const UserStatusSchema = z.enum(USER_STATUSES);
export type UserStatus = z.infer<typeof UserStatusSchema>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164_PHONE_PATTERN = /^\+[1-9]\d{6,14}$/;

export function normalizeIdentifier(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  return trimmed;
}

export const AuthIdentifierSchema = z
  .string()
  .min(3)
  .max(255)
  .refine((value) => {
    const trimmed = value.trim();
    return EMAIL_PATTERN.test(trimmed) || E164_PHONE_PATTERN.test(trimmed);
  }, 'Must be a valid email address or E.164 phone number (e.g. +919876543210)');

export const LoginRequestSchema = z.strictObject({
  identifier: AuthIdentifierSchema,
  password: z.string().min(8).max(128),
  deviceName: z.string().min(1).max(120).optional(),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const AuthUserSummarySchema = z.strictObject({
  id: z.uuid(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  displayName: z.string().nullable(),
  preferredLocale: z.string().min(2).max(16),
  status: UserStatusSchema,
});

export type AuthUserSummary = z.infer<typeof AuthUserSummarySchema>;

export const AuthTokenResponseSchema = z.strictObject({
  accessToken: z.string().min(1),
  tokenType: z.literal('Bearer'),
  expiresInSeconds: z.number().int().positive(),
  refreshToken: z.string().min(1).optional(),
  user: AuthUserSummarySchema,
});

export type AuthTokenResponse = z.infer<typeof AuthTokenResponseSchema>;

export const RefreshRequestSchema = z.strictObject({
  refreshToken: z.string().min(1).max(512).optional(),
});

export type RefreshRequest = z.infer<typeof RefreshRequestSchema>;

export const LogoutRequestSchema = z.strictObject({
  refreshToken: z.string().min(1).max(512).optional(),
});

export type LogoutRequest = z.infer<typeof LogoutRequestSchema>;

export const OtpRequestSchema = z.strictObject({
  identifier: AuthIdentifierSchema,
  channel: OtpChannelSchema,
  purpose: OtpPurposeSchema.default('login'),
});

export type OtpRequest = z.infer<typeof OtpRequestSchema>;

export const OtpRequestResponseSchema = z.strictObject({
  message: z.string().min(1),
  expiresInSeconds: z.number().int().positive(),
});

export type OtpRequestResponse = z.infer<typeof OtpRequestResponseSchema>;

export const OtpVerifyRequestSchema = z.strictObject({
  identifier: AuthIdentifierSchema,
  purpose: OtpPurposeSchema.default('login'),
  code: z.string().regex(/^\d{6}$/, 'OTP code must be exactly 6 digits'),
  deviceName: z.string().min(1).max(120).optional(),
});

export type OtpVerifyRequest = z.infer<typeof OtpVerifyRequestSchema>;

export const OtpVerifyResponseSchema = z.strictObject({
  verified: z.literal(true),
  purpose: OtpPurposeSchema,
  auth: AuthTokenResponseSchema.optional(),
});

export type OtpVerifyResponse = z.infer<typeof OtpVerifyResponseSchema>;

export const SessionSummarySchema = z.strictObject({
  id: z.uuid(),
  deviceName: z.string().nullable(),
  userAgent: z.string().nullable(),
  ipAddress: z.string().nullable(),
  createdAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime().nullable(),
  expiresAt: z.iso.datetime(),
  current: z.boolean(),
});

export type SessionSummary = z.infer<typeof SessionSummarySchema>;

export const SessionsListResponseSchema = z.strictObject({
  sessions: z.array(SessionSummarySchema),
});

export type SessionsListResponse = z.infer<typeof SessionsListResponseSchema>;

export const LogoutResponseSchema = z.strictObject({
  loggedOut: z.literal(true),
  revokedSessions: z.number().int().nonnegative(),
});

export type LogoutResponse = z.infer<typeof LogoutResponseSchema>;
