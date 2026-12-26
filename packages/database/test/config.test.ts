import { describe, expect, it } from 'vitest';
import { parseMigrationDbEnv, parseRuntimeDbEnv } from '../src/config.js';

describe('database environment parsing', () => {
  it('parses valid runtime DB config with safe defaults', () => {
    const config = parseRuntimeDbEnv({
      DATABASE_URL: 'postgresql://supervista_app:dev_pass@127.0.0.1:5432/supervista_dev',
    });

    expect(config).toEqual({
      connectionString: 'postgresql://supervista_app:dev_pass@127.0.0.1:5432/supervista_dev',
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ssl: false,
    });
  });

  it('parses explicit pool bounds and SSL flag', () => {
    const config = parseRuntimeDbEnv({
      DATABASE_URL: 'postgres://supervista_app:dev_pass@db.internal:5432/supervista',
      DB_POOL_MAX: '5',
      DB_IDLE_TIMEOUT_MS: '15000',
      DB_CONNECTION_TIMEOUT_MS: '2500',
      DB_SSL: 'true',
    });

    expect(config.max).toBe(5);
    expect(config.ssl).toBe(true);
  });

  it('rejects invalid URLs without leaking raw credentials', () => {
    expect(() =>
      parseRuntimeDbEnv({ DATABASE_URL: 'mysql://super_secret_password@localhost/db' }),
    ).toThrow(/DATABASE_URL/);
    expect(() =>
      parseRuntimeDbEnv({ DATABASE_URL: 'mysql://super_secret_password@localhost/db' }),
    ).not.toThrow(/super_secret_password/);

    expect(() =>
      parseMigrationDbEnv({ DATABASE_MIGRATION_URL: 'not_a_url_secret_token' }),
    ).not.toThrow(/not_a_url_secret_token/);
  });

  it('rejects out-of-range pool settings', () => {
    expect(() =>
      parseRuntimeDbEnv({
        DATABASE_URL: 'postgresql://supervista_app:dev_pass@127.0.0.1:5432/supervista_dev',
        DB_POOL_MAX: '0',
      }),
    ).toThrow(/DB_POOL_MAX/);
  });
});
