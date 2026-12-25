import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTestId } from '../src/index.js';

describe('createTestId', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses "test" as the default prefix with a base36 timestamp', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);

    expect(createTestId()).toBe(`test-${(1_700_000_000_000).toString(36)}`);
  });

  it('uses a provided custom prefix', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);

    expect(createTestId('school')).toBe(`school-${(1_700_000_000_000).toString(36)}`);
  });

  it('produces a non-empty string matching the expected prefix-timestamp pattern', () => {
    const id = createTestId('student');

    expect(id).toMatch(/^student-[a-z0-9]+$/);
  });
});
