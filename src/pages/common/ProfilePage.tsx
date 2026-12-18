import { type RoleName, getRolePolicy } from '../../rbac/rbac';

export default function ProfilePage({ role }: { role: RoleName }) {
  const policy = getRolePolicy(role);
  const enabledActions = Object.entries(policy.actions)
    .filter(([, allowed]) => allowed)
    .map(([act]) => act.toUpperCase());

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">IDENTITY / EMPLOYEE PROFILE</div>
          <h1>My Profile & Permissions</h1>
          <p>Active employee credentials, department assignment, and RBAC policy.</p>
        </div>
      </div>

      <div className="profile-grid">
        <div className="panel profile-card">
          <div className="profile-hero">
            <div className="avatar-lg">{policy.employeeName.slice(0, 1)}</div>
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>{policy.employeeName}</h3>
              <p style={{ margin: '4px 0 0', fontSize: 11, color: 'var(--color-primary)', fontWeight: 700 }}>
                {policy.role}
              </p>
            </div>
          </div>

          <div className="detail-rows">
            <div className="detail-row">
              <span>Employee ID</span>
              <b>{policy.employeeId}</b>
            </div>
            <div className="detail-row">
              <span>Email</span>
              <b>{policy.email}</b>
            </div>
            <div className="detail-row">
              <span>Department</span>
              <b>{policy.department}</b>
            </div>
            <div className="detail-row">
              <span>Record Scope</span>
              <b>{policy.dataScope.toUpperCase()}</b>
            </div>
          </div>
        </div>

        <div className="panel profile-card">
          <h3>Permitted Actions</h3>
          <p style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>
            Operations permitted for your assigned role in this workspace:
          </p>
          <div className="perm-tags">
            {enabledActions.length > 0 ? (
              enabledActions.map((a) => (
                <span className="perm-tag" key={a}>
                  {a}
                </span>
              ))
            ) : (
              <span className="readonly-badge">READ-ONLY</span>
            )}
          </div>

          <h3 style={{ marginTop: 22 }}>Permitted Routes</h3>
          <div className="perm-tags">
            {policy.allowedRoutes.map((route) => (
              <span className="perm-tag" key={route}>
                {route === '*' ? 'All Modules (*)' : route}
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

