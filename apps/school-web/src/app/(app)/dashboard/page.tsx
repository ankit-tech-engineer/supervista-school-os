'use client';

import Link from 'next/link';
import { useSessionContext } from '@/components/session-context';

export default function DashboardPage() {
  const { context } = useSessionContext();
  const activeOrg = context.organizations.find(
    (o) => o.id === (context.activeContext.organizationId ?? context.organizations[0]?.id),
  );
  const activeSchool = context.schools.find((s) => s.id === context.activeContext.schoolId);
  const activeBranch = context.branches.find((b) => b.id === context.activeContext.branchId);
  const scopedBranches =
    activeSchool !== undefined
      ? context.branches.filter((b) => b.schoolId === activeSchool.id)
      : context.branches.filter((b) => b.organizationId === activeOrg?.id);

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Dashboard</h1>
      <p className="muted">
        Signed in as{' '}
        <strong>{context.user.displayName ?? context.user.email ?? context.user.phone}</strong>
      </p>

      <div className="grid" style={{ marginTop: '1rem' }}>
        <div className="card">
          <div className="muted">Active Organization</div>
          <h3 style={{ margin: '0.35rem 0 0' }}>{activeOrg?.name ?? 'Not selected'}</h3>
          <p className="muted" style={{ marginBottom: 0 }}>
            {activeOrg !== undefined
              ? `${activeOrg.defaultTimezone} · ${activeOrg.defaultCurrency}`
              : 'Select an organization from the top bar.'}
          </p>
        </div>

        <div className="card">
          <div className="muted">Active School</div>
          <h3 style={{ margin: '0.35rem 0 0' }}>
            {activeSchool?.name ?? 'All accessible schools'}
          </h3>
          <p className="muted" style={{ marginBottom: 0 }}>
            {activeSchool?.boardCode !== null && activeSchool?.boardCode !== undefined
              ? `Board: ${activeSchool.boardCode}`
              : `${context.schools.length} school(s) available`}
          </p>
        </div>

        <div className="card">
          <div className="muted">Active Branch</div>
          <h3 style={{ margin: '0.35rem 0 0' }}>
            {activeBranch?.name ??
              (activeSchool !== undefined && scopedBranches.length === 0
                ? 'No branches'
                : 'All accessible branches')}
          </h3>
          <p className="muted" style={{ marginBottom: 0 }}>
            {activeSchool !== undefined
              ? `${scopedBranches.length} branch(es) in this school`
              : `${scopedBranches.length} branch(es) available`}
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <h3 style={{ marginTop: 0 }}>Quick Actions</h3>
        <Link href="/schools" className="btn">
          Manage Schools & Branches
        </Link>
      </div>
    </div>
  );
}
