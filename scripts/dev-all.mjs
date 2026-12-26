import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import readline from 'node:readline';

const rootDir = process.cwd();
const useColor = process.env['NO_COLOR'] === undefined && process.stdout.isTTY === true;

const colors = {
  reset: useColor ? '\x1b[0m' : '',
  cyan: useColor ? '\x1b[36m' : '',
  magenta: useColor ? '\x1b[35m' : '',
  green: useColor ? '\x1b[32m' : '',
  yellow: useColor ? '\x1b[33m' : '',
  gray: useColor ? '\x1b[90m' : '',
};

/**
 * Registry of runnable workspace apps.
 * Future apps start automatically once their directory contains a package.json.
 */
const SERVICE_REGISTRY = [
  {
    name: 'api',
    packageName: '@supervista/api',
    dir: 'apps/api',
    color: colors.cyan,
    portEnv: 'API_PORT',
    defaultPort: '3000',
    injectEnv: (port) => ({
      API_PORT: port,
      CORS_ORIGINS: process.env['CORS_ORIGINS'] ?? 'http://localhost:3001,http://localhost:3002',
    }),
  },
  {
    name: 'worker',
    packageName: '@supervista/worker',
    dir: 'apps/worker',
    color: colors.magenta,
    portEnv: null,
    defaultPort: null,
    injectEnv: () => ({}),
  },
  {
    name: 'platform-admin-web',
    packageName: '@supervista/platform-admin-web',
    dir: 'apps/platform-admin-web',
    color: colors.green,
    portEnv: 'PLATFORM_ADMIN_PORT',
    defaultPort: '3001',
    injectEnv: (port) => ({ PORT: port }),
  },
  {
    name: 'school-web',
    packageName: '@supervista/school-web',
    dir: 'apps/school-web',
    color: colors.yellow,
    portEnv: 'SCHOOL_WEB_PORT',
    defaultPort: '3002',
    injectEnv: (port) => ({ PORT: port }),
  },
];

const requestedNames = new Set(process.argv.slice(2).filter((arg) => arg !== '--'));

function resolveServices() {
  const active = [];
  const skipped = [];

  for (const service of SERVICE_REGISTRY) {
    if (requestedNames.size > 0 && !requestedNames.has(service.name)) {
      continue;
    }

    const pkgPath = join(rootDir, service.dir, 'package.json');
    if (!existsSync(pkgPath)) {
      skipped.push(service);
      continue;
    }

    const port =
      service.portEnv !== null ? (process.env[service.portEnv] ?? service.defaultPort) : null;

    active.push({ ...service, port });
  }

  return { active, skipped };
}

function assertUniquePorts(services) {
  const used = new Map();
  for (const service of services) {
    if (service.port === null) {
      continue;
    }
    const existing = used.get(service.port);
    if (existing !== undefined) {
      throw new Error(
        `Port conflict: "${existing}" and "${service.name}" are both assigned port ${service.port}.`,
      );
    }
    used.set(service.port, service.name);
  }
}

function formatPrefix(service) {
  return `${service.color}[${service.name}]${colors.reset}`;
}

function attachPrefixedOutput(stream, target, prefix) {
  if (stream === null) {
    return;
  }
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  rl.on('line', (line) => {
    target.write(`${prefix} ${line}\n`);
  });
}

function terminateChild(child) {
  if (child.exitCode !== null || child.pid === undefined) {
    return;
  }

  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
    return;
  }

  child.kill('SIGTERM');
}

const { active, skipped } = resolveServices();

if (active.length === 0) {
  process.stderr.write(
    'No matching workspace apps found to start. Check apps/* or your filter arguments.\n',
  );
  process.exit(1);
}

assertUniquePorts(active);

process.stdout.write('\nSuperVista School OS — Local Dev Runner\n');
process.stdout.write('----------------------------------------\n');
for (const service of active) {
  const portLabel = service.port !== null ? `http://localhost:${service.port}` : 'no HTTP port';
  process.stdout.write(`  ${formatPrefix(service)} ${service.packageName} (${portLabel})\n`);
}
if (skipped.length > 0) {
  process.stdout.write(
    `${colors.gray}  Skipped (not created yet): ${skipped.map((s) => s.name).join(', ')}${colors.reset}\n`,
  );
}
process.stdout.write('----------------------------------------\n\n');

const children = new Map();
let shuttingDown = false;

function shutdownAll(signal, exitCode = 0) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  process.stdout.write(`\nStopping all apps (${signal})...\n`);
  for (const child of children.values()) {
    terminateChild(child);
  }
  setTimeout(() => process.exit(exitCode), 500).unref();
}

for (const service of active) {
  const prefix = formatPrefix(service);
  const env = {
    ...process.env,
    ...service.injectEnv(service.port),
  };

  const child = spawn('pnpm', ['--filter', service.packageName, 'dev'], {
    cwd: rootDir,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });

  children.set(service.name, child);
  attachPrefixedOutput(child.stdout, process.stdout, prefix);
  attachPrefixedOutput(child.stderr, process.stderr, prefix);

  child.on('exit', (code, signal) => {
    children.delete(service.name);
    if (!shuttingDown) {
      const reason = signal !== null ? `signal ${signal}` : `code ${code ?? 0}`;
      process.stderr.write(`${prefix} exited unexpectedly (${reason}). Stopping remaining apps.\n`);
      shutdownAll('child_exit', typeof code === 'number' && code !== 0 ? code : 1);
    }
  });
}

process.on('SIGINT', () => shutdownAll('SIGINT', 0));
process.on('SIGTERM', () => shutdownAll('SIGTERM', 0));
