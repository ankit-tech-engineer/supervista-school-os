import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOpenApiDocument } from '../dist/openapi.js';

const currentDir = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(currentDir, '../../../docs/api/openapi.json');
const checkMode = process.argv.includes('--check');

const generated = `${JSON.stringify(buildOpenApiDocument(), null, 2)}\n`;

if (checkMode) {
  let existing = '';
  try {
    existing = readFileSync(outputPath, 'utf8');
  } catch {
    process.stderr.write(
      `Missing OpenAPI artifact at ${outputPath}. Run pnpm contracts:openapi.\n`,
    );
    process.exit(1);
  }

  if (existing !== generated) {
    process.stderr.write(
      `OpenAPI drift detected at ${outputPath}. Run pnpm contracts:openapi and commit the updated spec.\n`,
    );
    process.exit(1);
  }

  process.stdout.write('OpenAPI artifact is up to date.\n');
} else {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, generated, 'utf8');
  process.stdout.write(`Wrote OpenAPI specification to ${outputPath}\n`);
}
