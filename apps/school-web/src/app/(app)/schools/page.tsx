'use client';

import type { BoardCode, SchoolSummary } from '@supervista/contracts';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSessionContext } from '@/components/session-context';
import { EmptyView, ErrorView, LoadingView } from '@/components/state-views';
import { ApiClientError, schoolApiClient } from '@/lib/api-client';

export default function SchoolsPage() {
  const { context, refresh } = useSessionContext();
  const orgId = context.activeContext.organizationId ?? context.organizations[0]?.id ?? '';
  const canCreate = context.memberships.some(
    (m) => m.organizationId === orgId && m.scopeType === 'organization' && m.status === 'active',
  );

  const [schools, setSchools] = useState<SchoolSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [boardCode, setBoardCode] = useState<BoardCode>('CBSE');
  const [creating, setCreating] = useState(false);

  const loadSchools = useCallback(async () => {
    if (orgId.length === 0) {
      setSchools([]);
      setLoading(false);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await schoolApiClient.listSchools(orgId);
      setSchools(res.schools);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load schools.');
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void loadSchools();
  }, [loadSchools]);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (orgId.length === 0) return;
    setError(null);
    setCreating(true);
    try {
      await schoolApiClient.createSchool(orgId, { code, name, boardCode });
      setCode('');
      setName('');
      await Promise.all([loadSchools(), refresh()]);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create school.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Schools</h1>
      {error !== null ? <ErrorView message={error} /> : null}

      {canCreate ? (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <h3 style={{ marginTop: 0 }}>Add School</h3>
          <form
            onSubmit={(e) => void handleCreate(e)}
            style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}
          >
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="school-code">Code</label>
              <input
                id="school-code"
                className="input"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SVPS_02"
              />
            </div>
            <div className="field" style={{ marginBottom: 0, flex: 1, minWidth: '220px' }}>
              <label htmlFor="school-name">Name</label>
              <input
                id="school-name"
                className="input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="SuperVista Academy"
              />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="school-board">Board</label>
              <select
                id="school-board"
                className="select"
                value={boardCode}
                onChange={(e) => setBoardCode(e.target.value as BoardCode)}
              >
                <option value="CBSE">CBSE</option>
                <option value="ICSE">ICSE</option>
                <option value="STATE">STATE</option>
                <option value="IB">IB</option>
                <option value="CAMBRIDGE">CAMBRIDGE</option>
                <option value="CUSTOM">CUSTOM</option>
              </select>
            </div>
            <button className="btn" type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Create School'}
            </button>
          </form>
        </div>
      ) : null}

      {loading ? (
        <LoadingView label="Loading schools..." />
      ) : schools.length === 0 ? (
        <EmptyView title="No schools yet" message="Create your first school to start setup." />
      ) : (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Board</th>
                <th>Status</th>
                <th>Branches</th>
              </tr>
            </thead>
            <tbody>
              {schools.map((school) => (
                <tr key={school.id}>
                  <td>{school.code}</td>
                  <td>{school.name}</td>
                  <td>{school.boardCode ?? '—'}</td>
                  <td>
                    <span className="badge">{school.status}</span>
                  </td>
                  <td>
                    <Link href={`/schools/${school.id}/branches`}>Manage branches</Link>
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
