import { describe, expect, it } from 'vitest';
import { parseApiEnv } from '../src/config/env.js';

describe('parseApiEnv', () => {
  it('returns safe defaults when env is empty', () => {
    const env = parseApiEnv({});

    expect(env).toEqual({
      nodeEnv: 'development',
      logLevel: 'info',
      serviceVersion: '0.1.0',
      host: '0.0.0.0',
      port: 3000,
      corsOrigins: [],
      requestBodyLimit: '1mb',
      shutdownTimeoutMs: 10_000,
      trustProxy: 0,
    });
  });

  it('parses valid explicit configuration and CORS allowlist', () => {
    const env = parseApiEnv({
      NODE_ENV: 'production',
      LOG_LEVEL: 'warn',
      SERVICE_VERSION: '1.0.0',
      API_HOST: '127.0.0.1',
      API_PORT: '8080',
      CORS_ORIGINS: 'https://admin.supervista.in, https://school.supervista.in',
      REQUEST_BODY_LIMIT: '512kb',
      SHUTDOWN_TIMEOUT_MS: '15000',
      TRUST_PROXY: '1',
    });

    expect(env.nodeEnv).toBe('production');
    expect(env.port).toBe(8080);
    expect(env.corsOrigins).toEqual([
      'https://admin.supervista.in',
      'https://school.supervista.in',
    ]);
    expect(env.trustProxy).toBe(1);
  });

  it('rejects invalid port, log level, and malformed CORS origins without leaking raw values', () => {
    expect(() => parseApiEnv({ API_PORT: 'not-a-port' })).toThrow(/API_PORT/);
    expect(() => parseApiEnv({ LOG_LEVEL: 'super-secret-value' })).not.toThrow(
      /super-secret-value/,
    );
    expect(() => parseApiEnv({ CORS_ORIGINS: 'https://example.com/path' })).toThrow(/CORS_ORIGINS/);
    expect(() => parseApiEnv({ CORS_ORIGINS: 'ftp://example.com' })).toThrow(/CORS_ORIGINS/);
  });
});
