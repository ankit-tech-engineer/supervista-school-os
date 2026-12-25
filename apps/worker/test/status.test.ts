import { describe, expect, it } from 'vitest';
import { getWorkerStatus } from '../src/index.js';

describe('Worker scaffold', () => {
  it('exposes a stable service status contract', () => {
    expect(getWorkerStatus()).toEqual({
      service: 'supervista-worker',
      status: 'scaffold-ready',
    });
  });
});
