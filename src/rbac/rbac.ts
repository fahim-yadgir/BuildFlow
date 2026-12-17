import policies from './policy.json';
import { navGroups } from '../data/mockData';

export type RoleName = keyof typeof policies;

export type Action =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'export';

const CODE: Record<Action, string> = {
  view: 'v',
  create: 'c',
  edit: 'e',
  delete: 'd',
  approve: 'a',
  export: 'x',
};

const items = navGroups.flatMap((group) => group.items);

type CurrentUser = {
  name: string;
  email: string;
  role: RoleName;
  id: string | number;
  permissions?: Record<string, string>;
  locations?: string[];
  businessId?: string | number;
};

let current: CurrentUser | null = null;

export const setCurrentUser = (
  user: CurrentUser | null
) => {
  current = user;
};

export const getCurrentUser = () => current;

export const clearCurrentUser = () => {
  current = null;
};

export const getRoleTemplate = (
  role: RoleName
): Record<string, string> => {
  const policy = policies[role] ?? policies['Reports Viewer'];

  return {
    ...(policy.modules as unknown as Record<string, string>),
  };
};

const modulesOf = (
  role: RoleName
): Record<string, string> => {
  if (role === 'Administrator') {
    return { '*': 'vcedax' };
  }

  if (
    current &&
    current.role === role &&
    current.permissions
  ) {
    return current.permissions;
  }

  return getRoleTemplate(role);
};

export function canPerformAction(
  role: RoleName,
  action: Action,
  module?: string
): boolean {
  if (role === 'Administrator') return true;

  if (role === 'Super Admin') {
    return true;
  }

  const modules = modulesOf(role);

  const flags = module
    ? modules['*'] ?? modules[module] ?? ''
    : Object.values(modules).join('');

  return flags.includes(CODE[action]);
}

export function canAccessRoute(
  role: RoleName,
  path: string
): boolean {
  if (role === 'Administrator') return true;

  if (
    path === '/' ||
    path === '/profile' ||
    path === '/settings'
  ) {
    return true;
  }

  const item = items.find(
    (navigationItem) => navigationItem[1] === path
  );

  if (!item) return false;

  return canPerformAction(role, 'view', item[0]);
}

export const PARTNER_TYPES: Partial<
  Record<RoleName, string[]>
> = {
  'Sales Staff': [
    'Retailer',
    'Wholesaler',
    'Contractor',
    'Architect',
    'Broker',
  ],

  'Purchase Staff': ['Retailer', 'Wholesaler', 'Contractor', 'Architect', 'Broker'],

  'Transport Staff': ['Transporter'],
};

export function getRolePolicy(role: RoleName) {
  const policy =
    policies[role] ?? policies['Reports Viewer'];

  const admin =
    role === 'Administrator' ||
    role === 'Owner / Management';

  const sales = role === 'Sales Staff';
  const driver = role === 'Driver';

  return {
    role,

    employeeId:
      current?.role === role
        ? `EMP-U${current.id}`
        : policy.id,

    employeeName:
      current?.role === role
        ? current.name
        : policy.name,

    email:
      current?.role === role
        ? current.email
        : policy.email,

    department: policy.dept,
    dataScope: policy.scope,

    allowedRoutes:
      role === 'Administrator'
        ? ['*']
        : items
            .map((item) => item[1])
            .filter((route) => canAccessRoute(role, route)),

    actions: Object.fromEntries(
      (
        [
          'create',
          'edit',
          'delete',
          'approve',
          'export',
        ] as Action[]
      ).map((action) => [
        action,
        canPerformAction(role, action),
      ])
    ),

    dashboard: {
      totalSales: admin
        ? 'all'
        : sales
          ? 'own'
          : 'none',

      totalPurchases:
        admin || role === 'Purchase Staff',

      completeInventory:
        admin || role === 'Inventory Staff',

      assignedOrders: admin
        ? 'all'
        : sales
          ? 'own'
          : 'none',

      employeeActivities: admin
        ? 'all'
        : 'own',

      deliveryTracking:
        admin || role === 'Dispatch Manager'
          ? 'all'
          : driver
            ? 'assigned'
            : sales
              ? 'relevant'
              : 'none',

      financialReports: admin,
    },
  };
}