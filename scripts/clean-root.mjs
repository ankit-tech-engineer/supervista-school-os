import { rm } from 'node:fs/promises';

await rm('.turbo', { recursive: true, force: true });
