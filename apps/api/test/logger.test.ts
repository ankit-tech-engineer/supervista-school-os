import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../src/platform/logging/logger.js';

function captureLogs() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });
  return { lines, stream };
}

describe('API structured logger', () => {
  it('emits structured JSON logs with service metadata and redacts sensitive fields', () => {
    const { lines, stream } = captureLogs();
    const logger = createLogger({ level: 'info', env: 'test', destination: stream });

    logger.info(
      {
        requestId: 'req_test_1',
        password: 'plain-password',
        token: 'jwt-token',
        nested: {
          otp: '123456',
          apiKey: 'sk-live-secret',
          safeField: 'visible',
        },
        req: {
          headers: {
            authorization: 'Bearer secret-bearer',
            cookie: 'session=secret',
          },
        },
      },
      'test_event',
    );

    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0] ?? '{}') as Record<string, unknown>;
    expect(parsed['service']).toBe('supervista-api');
    expect(parsed['env']).toBe('test');
    expect(parsed['level']).toBe('info');
    expect(parsed['requestId']).toBe('req_test_1');
    expect(parsed['password']).toBe('[REDACTED]');
    expect(parsed['token']).toBe('[REDACTED]');

    const nested = parsed['nested'] as Record<string, unknown>;
    expect(nested['otp']).toBe('[REDACTED]');
    expect(nested['apiKey']).toBe('[REDACTED]');
    expect(nested['safeField']).toBe('visible');

    const req = parsed['req'] as { headers: Record<string, unknown> };
    expect(req.headers['authorization']).toBe('[REDACTED]');
    expect(req.headers['cookie']).toBe('[REDACTED]');
  });
});
