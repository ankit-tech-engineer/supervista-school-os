import { z } from 'zod';

export const TenantContextSchema = z.strictObject({
  organizationId: z.uuid(),
  schoolId: z.uuid().optional(),
  branchId: z.uuid().optional(),
  userId: z.uuid().optional(),
});

export type TenantContext = z.infer<typeof TenantContextSchema>;

export const UserContextSchema = z.strictObject({
  userId: z.uuid(),
});

export type UserContext = z.infer<typeof UserContextSchema>;

export function parseTenantContext(input: unknown): TenantContext {
  return TenantContextSchema.parse(input);
}

export function parseUserContext(input: unknown): UserContext {
  return UserContextSchema.parse(input);
}
