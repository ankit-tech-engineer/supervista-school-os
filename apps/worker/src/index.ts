const serviceName = 'supervista-worker';

export function getWorkerStatus(): { service: string; status: 'scaffold-ready' } {
  return { service: serviceName, status: 'scaffold-ready' };
}

if (process.env['NODE_ENV'] !== 'test') {
  process.stdout.write(`${JSON.stringify(getWorkerStatus())}\n`);
}
