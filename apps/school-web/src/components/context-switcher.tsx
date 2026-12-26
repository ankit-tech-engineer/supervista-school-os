'use client';

import type { MeContextResponse } from '@supervista/contracts';

export function ContextSwitcher({
  context,
  onSwitch,
  disabled,
}: {
  context: MeContextResponse;
  onSwitch: (next: {
    organizationId: string;
    schoolId: string | null;
    branchId: string | null;
  }) => Promise<void>;
  disabled: boolean;
}) {
  const activeOrgId = context.activeContext.organizationId ?? context.organizations[0]?.id ?? '';
  const availableSchools = context.schools.filter((s) => s.organizationId === activeOrgId);
  const activeSchoolId = context.activeContext.schoolId ?? '';
  const availableBranches = context.branches.filter(
    (b) => b.organizationId === activeOrgId && b.schoolId === activeSchoolId,
  );
  const activeBranchId = context.activeContext.branchId ?? '';

  if (context.organizations.length === 0) {
    return <span className="muted">No active organizations</span>;
  }

  return (
    <div className="switcher" aria-label="Tenant context switcher">
      <select
        id="ctx-organization"
        name="organizationId"
        className="select"
        aria-label="Organization"
        disabled={disabled}
        value={activeOrgId}
        onChange={(e) => {
          void onSwitch({ organizationId: e.target.value, schoolId: null, branchId: null });
        }}
      >
        {context.organizations.map((org) => (
          <option key={org.id} value={org.id}>
            {org.name}
          </option>
        ))}
      </select>

      <select
        id="ctx-school"
        name="schoolId"
        className="select"
        aria-label="School"
        disabled={disabled || availableSchools.length === 0}
        value={activeSchoolId}
        onChange={(e) => {
          void onSwitch({
            organizationId: activeOrgId,
            schoolId: e.target.value.length > 0 ? e.target.value : null,
            branchId: null,
          });
        }}
      >
        <option value="">All schools</option>
        {availableSchools.map((school) => (
          <option key={school.id} value={school.id}>
            {school.name}
          </option>
        ))}
      </select>

      {availableBranches.length > 0 ? (
        <select
          id="ctx-branch"
          name="branchId"
          className="select"
          aria-label="Branch"
          disabled={disabled}
          value={activeBranchId}
          onChange={(e) => {
            void onSwitch({
              organizationId: activeOrgId,
              schoolId: activeSchoolId,
              branchId: e.target.value.length > 0 ? e.target.value : null,
            });
          }}
        >
          <option value="">All branches</option>
          {availableBranches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}
