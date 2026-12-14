import policies from '../rbac/policy.json';
import { navGroups } from '../data/mockData';

export type Permissions = Record<string, string>;
const ADMIN_ONLY = ['Shops', 'Godowns', 'User Management', 'Role & Permissions', 'Settings', 'Dashboard', 'My Profile'];
const ACTIONS = [['v', 'View'], ['c', 'Add'], ['e', 'Edit'], ['d', 'Delete']];

export const roleTemplate = (role: string): Permissions => ({ ...((policies as any)[role]?.modules ?? {}) });

export default function PermissionGrid({ value, onChange }: { value: Permissions; onChange: (p: Permissions) => void }) {
  const modules = navGroups.flatMap((g) => g.items.map((i) => i[0])).filter((m) => !ADMIN_ONLY.includes(m));
  const toggle = (module: string, code: string, on: boolean) => {
    let flags = (value[module] ?? '').replace(code, '');
    if (on) flags += code;
    if (on && !flags.includes('v')) flags += 'v';
    const next = { ...value, [module]: flags };
    if (!flags.includes('v')) delete next[module];
    onChange(next);
  };
  return (
    <fieldset>
      <legend>Feature permissions</legend>
      <table className="perm">
        <thead><tr><th>Feature</th>{ACTIONS.map(([, label]) => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>
          {modules.map((m) => (
            <tr key={m}>
              <td>{m}</td>
              {ACTIONS.map(([code, label]) => (
                <td key={code}>
                  <input type="checkbox" aria-label={`${label} ${m}`} checked={(value[m] ?? '').includes(code)} onChange={(e) => toggle(m, code, e.target.checked)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </fieldset>
  );
}