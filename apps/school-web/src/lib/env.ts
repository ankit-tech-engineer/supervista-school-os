export const webConfig = {
  apiBaseUrl: process.env['NEXT_PUBLIC_API_BASE_URL'] ?? 'http://localhost:3000/api/v1',
  useMocks: process.env['NEXT_PUBLIC_USE_API_MOCKS'] === 'true',
} as const;
