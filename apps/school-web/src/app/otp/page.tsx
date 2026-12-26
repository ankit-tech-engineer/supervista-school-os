'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ErrorView } from '@/components/state-views';
import { ApiClientError, schoolApiClient } from '@/lib/api-client';
import { webConfig } from '@/lib/env';

export default function OtpPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState(webConfig.useMocks ? 'admin@supervista.in' : '');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [code, setCode] = useState('');
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleRequest(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await schoolApiClient.requestOtp({ identifier, channel, purpose: 'login' });
      setSentMessage(res.message);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof TypeError) {
        setError(
          'Unable to reach the API server. Ensure the API is running and allows this origin.',
        );
      } else {
        setError('Unable to request OTP.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await schoolApiClient.verifyOtp({
        identifier,
        purpose: 'login',
        code,
        deviceName: 'School Web',
      });
      if (res.auth !== undefined) {
        router.push('/dashboard');
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Invalid or expired OTP code.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <div className="card auth-card">
        <h1 style={{ marginTop: 0, marginBottom: '0.25rem', fontSize: '1.35rem' }}>OTP Sign In</h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: '1.25rem' }}>
          Request a 6-digit verification code.
        </p>

        {error !== null ? <ErrorView message={error} /> : null}
        {sentMessage !== null && error === null ? (
          <div className="alert alert-success" role="status">
            {sentMessage}
          </div>
        ) : null}

        {sentMessage === null ? (
          <form key="otp-request-form" onSubmit={(e) => void handleRequest(e)}>
            <div className="field">
              <label htmlFor="otp-identifier">Email or Phone</label>
              <input
                id="otp-identifier"
                name="identifier"
                className="input"
                type="text"
                required
                placeholder="admin@school.in or +919876543210"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="otp-channel">Channel</label>
              <select
                id="otp-channel"
                name="channel"
                className="select"
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'email' | 'sms')}
              >
                <option value="email">Email</option>
                <option value="sms">SMS</option>
              </select>
            </div>
            <button
              key="otp-send-btn"
              className="btn"
              type="submit"
              disabled={busy}
              style={{ width: '100%' }}
            >
              {busy ? 'Sending...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form key="otp-verify-form" onSubmit={(e) => void handleVerify(e)}>
            <div className="field">
              <label htmlFor="otp-code">6-digit code</label>
              <input
                id="otp-code"
                name="code"
                className="input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
              />
            </div>
            <button
              key="otp-verify-btn"
              className="btn"
              type="submit"
              disabled={busy}
              style={{ width: '100%' }}
            >
              {busy ? 'Verifying...' : 'Verify & Sign In'}
            </button>
            <button
              key="otp-change-btn"
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%', marginTop: '0.5rem' }}
              onClick={() => {
                setSentMessage(null);
                setError(null);
                setCode('');
              }}
            >
              Change email/phone
            </button>
          </form>
        )}

        <p className="muted" style={{ marginTop: '1rem', marginBottom: 0, textAlign: 'center' }}>
          <Link href="/login">Back to password sign in</Link>
        </p>
      </div>
    </main>
  );
}
