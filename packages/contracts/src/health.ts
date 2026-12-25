import { z } from 'zod';

export const SERVICE_HEALTH_STATUS = 'scaffold-ready' as const;

export type ServiceHealthStatus = typeof SERVICE_HEALTH_STATUS;

export type ServiceHealth = {
  service: string;
  status: ServiceHealthStatus;
};

export function isServiceHealth(value: unknown): value is ServiceHealth {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record['service'] === 'string' &&
    record['service'].trim().length > 0 &&
    record['status'] === SERVICE_HEALTH_STATUS
  );
}

export const LivenessResponseSchema = z.strictObject({
  status: z.literal('ok'),
  service: z.string().min(1),
  version: z.string().min(1),
  timestamp: z.iso.datetime(),
  uptimeSeconds: z.number().nonnegative(),
});

export type LivenessResponse = z.infer<typeof LivenessResponseSchema>;

export const ReadinessCheckResultSchema = z.strictObject({
  name: z.string().min(1),
  status: z.enum(['ok', 'fail']),
  latencyMs: z.number().nonnegative().optional(),
});

export type ReadinessCheckResult = z.infer<typeof ReadinessCheckResultSchema>;

export const ReadinessResponseSchema = z.strictObject({
  status: z.enum(['ready', 'not_ready']),
  service: z.string().min(1),
  timestamp: z.iso.datetime(),
  checks: z.array(ReadinessCheckResultSchema),
});

export type ReadinessResponse = z.infer<typeof ReadinessResponseSchema>;
