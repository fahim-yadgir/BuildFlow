import policies from '../rbac/policy.json';
import { navGroups } from '../data/mockData';
import './permission.css';

export type Permissions = Record<string, string>;

type LocationOption = {
  value: string;
  label: string;
  type: 'Shop' | 'Godown';
};

type PermissionGridProps = {
  value: Permissions;
  onChange: (permissions: Permissions) => void;
  locations?: LocationOption[];
  selectedLocations?: string[];
  onLocationsChange?: (locations: string[]) => void;
  ownRecordsOnly?: boolean;
  onOwnRecordsOnlyChange?: (ownOnly: boolean) => void;
};

const OWNER_ONLY = [
  'Shops',
  'Godowns',
  'User Management',
  'Settings',
  'Dashboard',
  'My Profile',
];

const ACTIONS = [
  ['v', 'View'],
  ['c', 'Create'],
  ['e', 'Edit'],
  ['d', 'Delete'],
  ['x', 'Export'],
] as const;

export const roleTemplate = (role: string): Permissions => {
  const key = role === 'Owner' || role === 'Administrator' || role === 'Owner / Management'
    ? 'Owner'
    : role === 'Super Admin'
      ? 'Super Admin'
      : 'Staff';
  return {
    ...((policies as any)[key]?.modules ?? (policies as any).Staff.modules),
  };
};

export default function PermissionGrid({
  value,
  onChange,
  locations = [],
  selectedLocations = [],
  onLocationsChange,
  ownRecordsOnly = false,
  onOwnRecordsOnlyChange,
}: PermissionGridProps) {
  const modules = [
    ...new Set(
      navGroups
        .flatMap((group) => group.items.map((item) => item[0]))
        .filter((module) => !OWNER_ONLY.includes(module))
        .concat('Inventory')
    ),
  ];

  const togglePermission = (
    module: string,
    code: string,
    enabled: boolean
  ) => {
    const flags = new Set((value[module] ?? '').split(''));

    if (enabled) {
      flags.add(code);
      if (code !== 'v') flags.add('v');
    } else {
      flags.delete(code);
      if (code === 'v') {
        flags.clear();
      }
    }

    const next = { ...value };
    if (flags.size) {
      next[module] = [...flags].join('');
    } else {
      delete next[module];
    }

    onChange(next);
  };

  const toggleLocation = (location: string, enabled: boolean) => {
    if (!onLocationsChange) return;
    const next = new Set(selectedLocations);
    if (enabled) next.add(location);
    else next.delete(location);
    onLocationsChange([...next]);
  };

  const selectAllLocations = () => {
    if (!onLocationsChange) return;
    onLocationsChange(locations.map((location) => location.value));
  };

  const clearLocations = () => {
    onLocationsChange?.([]);
  };

  return (
    <div className="permission-editor">
      <fieldset className="permission-fieldset">
        <legend>Staff feature permissions</legend>

        <p className="permission-help">
          Select exactly which modules and actions this staff member can access.
        </p>

        {onOwnRecordsOnlyChange && (
          <label className="location-assignment-item" style={{ marginBottom: 12 }}>
            <input
              type="checkbox"
              checked={ownRecordsOnly}
              onChange={(event) => onOwnRecordsOnlyChange(event.target.checked)}
            />
            <span>Restrict to own created / assigned records only (Sales, Deliveries &amp; Partners)</span>
          </label>
        )}

        <div className="permission-table-wrap">
          <table className="perm">
            <thead>
              <tr>
                <th>Feature</th>
                {ACTIONS.map(([code, label]) => (
                  <th key={code}>{label}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {modules.map((module) => (
                <tr key={module}>
                  <td>{module}</td>
                  {ACTIONS.map(([code, label]) => (
                    <td key={code}>
                      <input
                        type="checkbox"
                        aria-label={`${label} ${module}`}
                        checked={(value[module] ?? '').includes(code)}
                        onChange={(event) =>
                          togglePermission(module, code, event.target.checked)
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </fieldset>

      {onLocationsChange && (
        <fieldset className="permission-fieldset location-fieldset">
          <legend>Shop and godown assignment</legend>

          <p className="permission-help">
            Select the locations this staff member is allowed to work with.
          </p>

          <div className="location-actions">
            <button type="button" className="secondary-btn" onClick={selectAllLocations}>
              Select all
            </button>
            <button type="button" className="secondary-btn" onClick={clearLocations}>
              Clear selection
            </button>
          </div>

          {locations.length === 0 ? (
            <p className="permission-empty">
              No shops or godowns are available. Add a location before assigning staff.
            </p>
          ) : (
            <div className="location-assignment-grid">
              {(['Shop', 'Godown'] as const).map((type) => {
                const group = locations.filter((location) => location.type === type);
                if (!group.length) return null;

                return (
                  <div className="location-assignment-group" key={type}>
                    <h4>{type} assignments</h4>
                    {group.map((location) => (
                      <label className="location-assignment-item" key={location.value}>
                        <input
                          type="checkbox"
                          checked={selectedLocations.includes(location.value)}
                          onChange={(event) =>
                            toggleLocation(location.value, event.target.checked)
                          }
                        />
                        <span>{location.label}</span>
                      </label>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </fieldset>
      )}
    </div>
  );
}