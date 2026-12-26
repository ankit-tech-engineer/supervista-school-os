import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    exclude: ['**/*.db.integration.test.ts', 'node_modules/**', 'dist/**'],
  },
});
