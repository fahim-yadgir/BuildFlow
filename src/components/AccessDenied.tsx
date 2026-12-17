import { Lock } from 'lucide-react';
import { type RoleName } from '../rbac/rbac';

export default function AccessDenied({
  role,
  path,
  onBack,
}: {
  role: RoleName;
  path: string;
  onBack: () => void;
}) {
  return (
    <div className="access-denied-box">
      <div className="kpi-icon" style={{ width: 46, height: 46, margin: '0 auto' }}>
        <Lock size={22} />
      </div>
      <h2>Access restricted</h2>
      <p>
        Your current role (<b>{role}</b>) does not have permission to open <b>{path}</b>.
      </p>
      <button type="button" className="primary-btn" onClick={onBack}>
        Return to Dashboard
      </button>
    </div>
  );
}

