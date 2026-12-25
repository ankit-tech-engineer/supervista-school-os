import { describe, expect, it } from 'vitest';
import { getApiStatus } from '../src/index.js';

describe('API scaffold', () => {
  it('exposes a stable service status contract', () => {
    expect(getApiStatus()).toEqual({
      service: 'supervista-api',
      status: 'scaffold-ready',
    });
  });
});
