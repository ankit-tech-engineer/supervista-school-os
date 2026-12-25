import type { ReadinessCheckResult } from '@supervista/contracts';
import { DEFAULT_READINESS_CHECK_TIMEOUT_MS } from '../../config/constants.js';

export type ReadinessCheck = {
  name: string;
  check: () => Promise<boolean>;
  timeoutMs?: number;
};

async function runWithTimeout(check: ReadinessCheck): Promise<ReadinessCheckResult> {
  const start = performance.now();
  const timeoutMs = check.timeoutMs ?? DEFAULT_READINESS_CHECK_TIMEOUT_MS;
  let timer: NodeJS.Timeout | undefined;

  try {
    const timeoutPromise = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs);
    });

    const ok = await Promise.race([check.check(), timeoutPromise]);
    const latencyMs = Math.round((performance.now() - start) * 100) / 100;

    return {
      name: check.name,
      status: ok ? 'ok' : 'fail',
      latencyMs,
    };
  } catch {
    const latencyMs = Math.round((performance.now() - start) * 100) / 100;
    return {
      name: check.name,
      status: 'fail',
      latencyMs,
    };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export class ReadinessRegistry {
  private readonly checks: ReadinessCheck[] = [];
  private draining = false;

  register(check: ReadinessCheck): void {
    this.checks.push(check);
  }

  markDraining(): void {
    this.draining = true;
  }

  isDraining(): boolean {
    return this.draining;
  }

  async evaluate(): Promise<{ ready: boolean; checks: ReadinessCheckResult[] }> {
    const results: ReadinessCheckResult[] = [
      {
        name: 'process',
        status: this.draining ? 'fail' : 'ok',
      },
    ];

    if (this.draining) {
      return { ready: false, checks: results };
    }

    const dependencyResults = await Promise.all(this.checks.map((check) => runWithTimeout(check)));
    results.push(...dependencyResults);

    const ready = results.every((result) => result.status === 'ok');
    return { ready, checks: results };
  }
}
