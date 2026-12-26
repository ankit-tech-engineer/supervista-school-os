import type { OtpChannel, OtpPurpose, UserStatus } from '@supervista/contracts';

export type IdentityUserRecord = {
  id: string;
  email: string | null;
  phone: string | null;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  failedLoginCount: number;
  lockedUntil: Date | null;
  displayName: string | null;
  preferredLocale: string;
  passwordHash: string | null;
};

export type RefreshSessionRecord = {
  id: string;
  userId: string;
  tokenFamilyId: string;
  tokenHash: string;
  deviceName: string | null;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  revokedReason: string | null;
  replacedBySessionId: string | null;
  createdAt: Date;
};

export type OtpChallengeRecord = {
  id: string;
  userId: string | null;
  identifier: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
  ipAddress: string | null;
  createdAt: Date;
};

export type RequestMeta = {
  userAgent: string | null;
  ipAddress: string | null;
  deviceName: string | null;
};
