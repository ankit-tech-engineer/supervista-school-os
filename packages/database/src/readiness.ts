import type { Pool } from 'pg';

export type DatabaseReadinessCheck = {
  name: 'database';
  timeoutMs: number;
  check: () => Promise<boolean>;
};

export function createDatabaseReadinessCheck(
  pool: Pool,
  timeoutMs = 2_000,
): DatabaseReadinessCheck {
  return {
    name: 'database',
    timeoutMs,
    async check(): Promise<boolean> {
      let timer: NodeJS.Timeout | undefined;
      try {
        const timeoutPromise = new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(false), timeoutMs);
        });

        const queryPromise = pool.query('SELECT 1').then(() => true);
        return await Promise.race([queryPromise, timeoutPromise]);
      } catch {
        // Never leak connection strings or driver details in readiness results.
        return false;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }
    },
  };
}
