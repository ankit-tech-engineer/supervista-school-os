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
