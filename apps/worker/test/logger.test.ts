import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createWorkerLogger } from '../src/logging/logger.js';

describe('Worker structured logger', () => {
  it('emits structured JSON logs and redacts sensitive fields', () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        lines.push(chunk.toString());
        callback();
      },
    });

    const logger = createWorkerLogger({ level: 'info', env: 'test', destination: stream });
    logger.info(
      { secret: 'top-secret', nested: { token: 'abc' }, job: 'heartbeat' },
      'worker_test',
    );

    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0] ?? '{}') as Record<string, unknown>;
    expect(parsed['service']).toBe('supervista-worker');
    expect(parsed['secret']).toBe('[REDACTED]');
    expect((parsed['nested'] as Record<string, unknown>)['token']).toBe('[REDACTED]');
    expect(parsed['job']).toBe('heartbeat');
  });
});
