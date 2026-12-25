export function createTestId(prefix = 'test'): string {
  return `${prefix}-${Date.now().toString(36)}`;
}
