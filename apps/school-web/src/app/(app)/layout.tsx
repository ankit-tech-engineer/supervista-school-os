'use client';

import type { MeContextResponse } from '@supervista/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ContextSwitcher } from '@/components/context-switcher';
import { SessionContext } from '@/components/session-context';
import { ErrorView, LoadingView } from '@/components/state-views';
import { ApiClientError, schoolApiClient } from '@/lib/api-client';
import { webConfig } from '@/lib/env';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [context, setContext] = useState<MeContextResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadContext = useCallback(async () => {
    setError(null);
    try {
      const data = await schoolApiClient.getMeContext();
      setContext(data);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        router.replace('/login');
        return;
      }
      setError(err instanceof ApiClientError ? err.message : 'Unable to load tenant context.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadContext();
  }, [loadContext]);

  async function handleSwitch(next: {
    organizationId: string;
    schoolId: string | null;
    branchId: string | null;
  }) {
    setSwitching(true);
    setError(null);
    try {
      await schoolApiClient.switchContext(next);
      await loadContext();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to switch tenant context.');
    } finally {
      setSwitching(false);
    }
  }

  async function handleLogout() {
    await schoolApiClient.logout();
    router.replace('/login');
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
          <Link href="/dashboard" className="brand">
            SuperVista School OS
          </Link>
          <nav className="nav" aria-label="Primary navigation">
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/schools">Schools</Link>
          </nav>
          {webConfig.useMocks ? <span className="badge">Mock Mode</span> : null}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {context !== null ? (
            <ContextSwitcher context={context} onSwitch={handleSwitch} disabled={switching} />
          ) : null}
          <button type="button" className="btn btn-secondary" onClick={() => void handleLogout()}>
            Sign out
          </button>
        </div>
      </header>

      <main className="container">
        {error !== null ? (
          <div>
            <ErrorView message={error} />
            {context === null ? (
              <Link href="/login" className="btn">
                Go to Sign in
              </Link>
            ) : null}
          </div>
        ) : null}
        {loading ? (
          <LoadingView label="Loading workspace context..." />
        ) : context !== null ? (
          <SessionContext.Provider
            value={{ context, refresh: loadContext, switchContext: handleSwitch }}
          >
            {children}
          </SessionContext.Provider>
        ) : null}
      </main>
    </div>
  );
}
