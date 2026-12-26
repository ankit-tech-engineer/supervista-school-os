'use client';

import type { MeContextResponse } from '@supervista/contracts';
import { createContext, useContext } from 'react';

export type SessionContextValue = {
  context: MeContextResponse;
  refresh: () => Promise<void>;
  switchContext: (next: {
    organizationId: string;
    schoolId: string | null;
    branchId: string | null;
  }) => Promise<void>;
};

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useSessionContext(): SessionContextValue {
  const value = useContext(SessionContext);
  if (value === null) {
    throw new Error('useSessionContext must be used inside the authenticated app layout.');
  }
  return value;
}
