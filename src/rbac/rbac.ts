import policies from './policy.json';
import { navGroups } from '../data/mockData';

export type RoleName = keyof typeof policies;

export type Action =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'export';

const CODE: Record<Action, string> = {
  view: 'v',
  create: 'c',
  edit: 'e',
  delete: 'd',
  export: 'x',
};

const items = navGroups.flatMap((group) => group.items);

export const isOwnerRole = (role: string | undefined): boolean =>
  role === 'Owner' || role === 'Administrator' || role === 'Owner / Management';

export const normalizeRole = (role: string | undefined): RoleName => {
  if (role === 'Super Admin') return 'Super Admin';
  if (isOwnerRole(role)) return 'Owner';
  return 'Staff';
};

type CurrentUser = {
  name: string;
  email: string;
  role: RoleName;
  id: string | number;
  permissions?: Record<string, string>;
  locations?: string[];
  businessId?: string | number;
  department?: string;
  ownRecordsOnly?: boolean;
};

let current: CurrentUser | null = null;

export const setCurrentUser = (user: CurrentUser | null) => {
  current = user;
};

export const getCurrentUser = () => current;

export const clearCurrentUser = () => {
  current = null;
};

export const getRoleTemplate = (role: string): Record<string, string> => {
  const normalized = normalizeRole(role);
  const policy = policies[normalized] ?? policies.Staff;
  return {
    ...(policy.modules as unknown as Record<string, string>),
  };
};

const modulesOf = (role: string): Record<string, string> => {
  const normalized = normalizeRole(role);
  if (normalized === 'Owner') {
    return { '*': 'vcedx' };
  }

  if (current && normalizeRole(current.role) === normalized && current.permissions) {
    return current.permissions;
  }

  return getRoleTemplate(normalized);
};

export function canPerformAction(
  role: string,
  action: Action,
  module?: string
): boolean {
  const normalized = normalizeRole(role);
  if (normalized === 'Owner' || normalized === 'Super Admin') return true;

  const modules = modulesOf(normalized);
  const flags = module
    ? modules['*'] ?? modules[module] ?? ''
    : Object.values(modules).join('');

  return flags.includes(CODE[action]);
}

export function canAccessRoute(role: string, path: string): boolean {
  const normalized = normalizeRole(role);
  if (normalized === 'Owner') return true;

  if (path === '/' || path === '/profile' || path === '/settings') {
    return true;
  }

  const item = items.find((navigationItem) => navigationItem[1] === path);
  if (!item) return false;

  // Quotation / Estimate shares Sales Orders permission unless configured separately
  if (item[0] === 'Quotation / Estimate') {
    return (
      canPerformAction(normalized, 'view', 'Quotation / Estimate') ||
      canPerformAction(normalized, 'view', 'Sales Orders')
    );
  }

  return canPerformAction(normalized, 'view', item[0]);
}

export function getRolePolicy(role: string) {
  const normalized = normalizeRole(role);
  const policy = policies[normalized] ?? policies.Staff;
  const owner = normalized === 'Owner';

  const dataScope = owner
    ? 'all'
    : current?.ownRecordsOnly
      ? 'own'
      : 'location';

  return {
    role: normalized,
    employeeId:
      current && normalizeRole(current.role) === normalized
        ? `${owner ? 'OWN' : 'STF'}-${current.id}`
        : policy.id,
    employeeName:
      current && normalizeRole(current.role) === normalized
        ? current.name
        : policy.name,
    email:
      current && normalizeRole(current.role) === normalized
        ? current.email
        : policy.email,
    department: owner ? 'Owner / Management' : current?.department || 'Operations',
    dataScope,
    allowedRoutes: owner
      ? ['*']
      : items.map((item) => item[1]).filter((route) => canAccessRoute(normalized, route)),
    actions: Object.fromEntries(
      (['create', 'edit', 'delete', 'export'] as Action[]).map((action) => [
        action,
        canPerformAction(normalized, action),
      ])
    ),
    dashboard: {
      totalSales: owner ? 'all' : canPerformAction(normalized, 'view', 'Sales Orders') ? (dataScope === 'own' ? 'own' : 'all') : 'none',
      totalPurchases: owner || canPerformAction(normalized, 'view', 'Procurement'),
      completeInventory: owner || canPerformAction(normalized, 'view', 'Products') || canPerformAction(normalized, 'view', 'Inventory'),
      assignedOrders: owner ? 'all' : canPerformAction(normalized, 'view', 'Sales Orders') ? (dataScope === 'own' ? 'own' : 'all') : 'none',
      employeeActivities: owner ? 'all' : 'own',
      deliveryTracking: owner
        ? 'all'
        : canPerformAction(normalized, 'view', 'Dispatch Tracking') || canPerformAction(normalized, 'view', 'Delivery Scheduling')
          ? (dataScope === 'own' ? 'assigned' : 'all')
          : 'none',
      financialReports: owner || canPerformAction(normalized, 'view', 'Reports & Analytics'),
    },
  };
}