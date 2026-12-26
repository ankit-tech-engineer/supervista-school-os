import { z } from 'zod';

export const TenantContextSchema = z.strictObject({
  organizationId: z.uuid(),
  schoolId: z.uuid().optional(),
});

export type TenantContext = z.infer<typeof TenantContextSchema>;

export function parseTenantContext(input: unknown): TenantContext {
  return TenantContextSchema.parse(input);
}
