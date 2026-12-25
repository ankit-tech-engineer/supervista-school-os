import type { ReadinessCheckResult } from '@supervista/contracts';

export type WorkerState = 'idle' | 'starting' | 'running' | 'stopping' | 'stopped';

export type WorkerHealthCheck = {
  name: string;
  check: () => Promise<boolean>;
};

export type WorkerHealthSnapshot = {
  state: WorkerState;
  healthy: boolean;
  checks: ReadinessCheckResult[];
};
