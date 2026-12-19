import { Sun, Moon, ShieldCheck, Database } from 'lucide-react';
import { type RoleName } from '../../rbac/rbac';

export default function SettingsPage({
  dark,
  setDark,
  role,
  setRole,
  notify,
  onLoadDemo,
}: {
  dark: boolean;
  setDark: (b: boolean) => void;
  role: RoleName;
  setRole: (r: RoleName) => void;
  notify: (s: string) => void;
  onLoadDemo: () => void;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SYSTEM / CONFIGURATION</div>
          <h1>Workspace settings</h1>
          <p>Manage your appearance and demo workspace preferences.</p>
        </div>
      </div>

      <div className="settings-grid">
        <div className="panel setting-card">
          <div className="setting-icon">
            <Sun />
          </div>
          <h3>Appearance</h3>
          <p>
            Choose the global application theme. All modules use centralized CSS variables.
          </p>
          <div className="theme-options">
            <button
              type="button"
              className={!dark ? 'chosen' : ''}
              onClick={() => setDark(false)}
            >
              <Sun /> Light
            </button>
            <button
              type="button"
              className={dark ? 'chosen' : ''}
              onClick={() => setDark(true)}
            >
              <Moon /> Dark
            </button>
          </div>
        </div>

        <div className="panel setting-card">
          <div className="setting-icon">
            <ShieldCheck />
          </div>
          <h3>Prototype information</h3>
          <p>
            This frontend uses local mock data. Authentication and permissions require
            backend enforcement before production.
          </p>
          <span className="status warning">Demo environment</span>
        </div>

        <div className="panel setting-card">
          <div className="setting-icon">
            <Database />
          </div>
          <h3>Demo data</h3>
          <p>Fill this business with 3 months of customers, invoices, payments, purchases, credit notes and expenses.</p>
          <button type="button" className="primary-btn" onClick={onLoadDemo}>
            Load 3 months demo data
          </button>
        </div>
      </div>
    </>
  );
}