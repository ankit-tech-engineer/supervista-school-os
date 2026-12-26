export const DB_ROLES = {
  migrator: 'supervista_migrator',
  runtime: 'supervista_app',
} as const;

export const TENANT_SETTING_KEYS = {
  organizationId: 'app.organization_id',
  schoolId: 'app.school_id',
  branchId: 'app.branch_id',
  userId: 'app.user_id',
} as const;

export const RLS_DEMO_TABLES = [
  'rls_demo_organizations',
  'rls_demo_schools',
  'rls_demo_records',
] as const;

export const IDENTITY_TABLES = [
  'users',
  'user_profiles',
  'user_credentials',
  'refresh_sessions',
  'otp_challenges',
] as const;

export const TENANCY_TABLES = [
  'organizations',
  'schools',
  'branches',
  'memberships',
  'tenant_settings',
] as const;
