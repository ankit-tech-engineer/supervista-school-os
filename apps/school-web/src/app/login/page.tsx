'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ErrorView } from '@/components/state-views';
import { ApiClientError, schoolApiClient } from '@/lib/api-client';
import { webConfig } from '@/lib/env';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState(webConfig.useMocks ? 'admin@supervista.in' : '');
  const [password, setPassword] = useState(webConfig.useMocks ? 'DemoPassword!2026' : '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await schoolApiClient.login({ identifier, password, deviceName: 'School Web' });
      router.push('/dashboard');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof TypeError) {
        setError(
          'Unable to reach the API server. Ensure the API is running and allows this origin.',
        );
      } else {
        setError('Please check your email/phone and password.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-wrap">
      <div className="card auth-card">
        <h1 style={{ marginTop: 0, marginBottom: '0.25rem', fontSize: '1.35rem' }}>
          SuperVista School OS
        </h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: '1.25rem' }}>
          Sign in to your school workspace{' '}
          {webConfig.useMocks ? <span className="badge">Mock Mode</span> : null}
        </p>

        {error !== null ? <ErrorView message={error} /> : null}

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="field">
            <label htmlFor="identifier">Email or Phone (E.164)</label>
            <input
              id="identifier"
              className="input"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="admin@school.in or +919876543210"
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </div>

          <button className="btn" type="submit" disabled={submitting} style={{ width: '100%' }}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="muted" style={{ marginTop: '1rem', marginBottom: 0, textAlign: 'center' }}>
          Prefer a one-time code? <Link href="/otp">Sign in with OTP</Link>
        </p>
      </div>
    </main>
  );
}
