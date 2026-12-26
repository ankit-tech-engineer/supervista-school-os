import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { closeDbPool, createMigrationPool } from './client.js';
import { parseMigrationDbEnv } from './config.js';

const currentDir = dirname(fileURLToPath(import.meta.url));
const defaultMigrationsFolder = resolve(currentDir, '../drizzle');

export async function runMigrations(options?: {
  migrationsFolder?: string;
  env?: NodeJS.ProcessEnv;
}): Promise<void> {
  const config = parseMigrationDbEnv(options?.env ?? process.env);
  const pool = createMigrationPool(config);

  try {
    const db = drizzle({ client: pool });
    await migrate(db, {
      migrationsFolder: options?.migrationsFolder ?? defaultMigrationsFolder,
    });
  } finally {
    await closeDbPool(pool);
  }
}

if (process.argv[1]?.endsWith('migrate.js') === true) {
  runMigrations()
    .then(() => {
      process.stdout.write(`${JSON.stringify({ event: 'db_migrations_applied', status: 'ok' })}\n`);
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Unknown migration error';
      const cause =
        err instanceof Error && err.cause instanceof Error ? err.cause.message : undefined;
      process.stderr.write(
        `${JSON.stringify({
          event: 'db_migrations_failed',
          error: message,
          ...(cause !== undefined ? { cause } : {}),
        })}\n`,
      );
      process.exit(1);
    });
}
