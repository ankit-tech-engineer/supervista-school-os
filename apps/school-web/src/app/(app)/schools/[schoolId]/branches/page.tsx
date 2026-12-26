'use client';

import type { BranchSummary } from '@supervista/contracts';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useSessionContext } from '@/components/session-context';
import { EmptyView, ErrorView, LoadingView } from '@/components/state-views';
import { ApiClientError, schoolApiClient } from '@/lib/api-client';

export default function BranchesPage() {
  const params = useParams<{ schoolId: string }>();
  const schoolId = params.schoolId;
  const { context, refresh } = useSessionContext();
  const orgId = context.activeContext.organizationId ?? context.organizations[0]?.id ?? '';
  const school = context.schools.find((s) => s.id === schoolId);
  const canCreate = context.memberships.some(
    (m) =>
      m.organizationId === orgId &&
      m.status === 'active' &&
      (m.scopeType === 'organization' || (m.scopeType === 'school' && m.schoolId === schoolId)),
  );

  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [creating, setCreating] = useState(false);

  const loadBranches = useCallback(async () => {
    if (orgId.length === 0 || schoolId.length === 0) {
      setBranches([]);
      setLoading(false);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await schoolApiClient.listBranches(orgId, schoolId);
      setBranches(res.branches);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load branches.');
    } finally {
      setLoading(false);
    }
  }, [orgId, schoolId]);

  useEffect(() => {
    void loadBranches();
  }, [loadBranches]);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (orgId.length === 0) return;
    setError(null);
    setCreating(true);
    try {
      await schoolApiClient.createBranch(orgId, schoolId, { code, name, isPrimary });
      setCode('');
      setName('');
      setIsPrimary(false);
      await Promise.all([loadBranches(), refresh()]);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create branch.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <p style={{ marginTop: 0 }}>
        <Link href="/schools">← Back to Schools</Link>
      </p>
      <h1 style={{ marginTop: 0 }}>Branches{school !== undefined ? ` — ${school.name}` : ''}</h1>
      {error !== null ? <ErrorView message={error} /> : null}

      {canCreate ? (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <h3 style={{ marginTop: 0 }}>Add Branch / Campus</h3>
          <form
            onSubmit={(e) => void handleCreate(e)}
            style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}
          >
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="branch-code">Code</label>
              <input
                id="branch-code"
                className="input"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SOUTH"
              />
            </div>
            <div className="field" style={{ marginBottom: 0, flex: 1, minWidth: '220px' }}>
              <label htmlFor="branch-name">Name</label>
              <input
                id="branch-name"
                className="input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="South Campus"
              />
            </div>
            <label
              htmlFor="branch-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.9rem',
                minHeight: '38px',
                cursor: 'pointer',
              }}
            >
              <input
                id="branch-primary"
                name="isPrimary"
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
              />
              Primary
            </label>
            <button className="btn" type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Create Branch'}
            </button>
          </form>
        </div>
      ) : null}

      {loading ? (
        <LoadingView label="Loading branches..." />
      ) : branches.length === 0 ? (
        <EmptyView title="No branches yet" message="Branches are optional for each school." />
      ) : (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Primary</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((branch) => (
                <tr key={branch.id}>
                  <td>{branch.code}</td>
                  <td>{branch.name}</td>
                  <td>{branch.isPrimary ? 'Yes' : 'No'}</td>
                  <td>
                    <span className="badge">{branch.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
