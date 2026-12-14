import policies from './policy.json';
import { navGroups } from '../data/mockData';

export type RoleName = keyof typeof policies;
export type Action = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'export';
const CODE: Record<Action, string> = { view: 'v', create: 'c', edit: 'e', delete: 'd', approve: 'a', export: 'x' };
const items = navGroups.flatMap((g) => g.items);

// Permissions chosen by the admin replace the role template for that staff member
const modulesOf = (role: RoleName): Record<string, string> =>
  current?.role === role && current.permissions && role !== 'Administrator' && role !== 'Super Admin'
    ? current.permissions
    : (policies[role] ?? policies['Reports Viewer']).modules as unknown as Record<string, string>;

export function canPerformAction(role: RoleName, action: Action, module?: string): boolean {
  const m = modulesOf(role);
  const flags = module ? m['*'] ?? m[module] ?? '' : Object.values(m).join('');
  return flags.includes(CODE[action]);
}

export function canAccessRoute(role: RoleName, path: string): boolean {
  if (['/', '/profile', '/settings'].includes(path)) return true;
  const title = items.find((i) => i[1] === path)?.[0];
  return !!title && canPerformAction(role, 'view', title);
}

type CurrentUser = { name: string; email: string; role: RoleName; id: number; permissions?: Record<string, string> };
let current: CurrentUser | null = null;
export const setCurrentUser = (u: CurrentUser | null) => { current = u; };

export const PARTNER_TYPES: Partial<Record<RoleName, string[]>> = {
  'Sales Staff': ['Retailer', 'Contractor', 'Architect', 'Broker'],
  'Purchase Staff': ['Supplier'],
  'Transport Staff': ['Transporter'],
};

export function getRolePolicy(role: RoleName) {
  const p = policies[role] ?? policies['Reports Viewer'];
  const admin = role === 'Administrator' || role === 'Owner / Management';
  const sales = role === 'Sales Staff';
  const driver = role === 'Driver';
  return {
    role,
    employeeId: current?.role === role && current.email !== p.email ? `EMP-U${current.id}` : p.id,
    employeeName: current?.role === role ? current.name : p.name,
    email: current?.role === role ? current.email : p.email,
    department: p.dept,
    dataScope: p.scope,
    allowedRoutes: role === 'Administrator' ? ['*'] : items.map((i) => i[1]).filter((r) => canAccessRoute(role, r)),
    actions: Object.fromEntries(
      (['create', 'edit', 'delete', 'approve', 'export'] as Action[]).map((a) => [a, canPerformAction(role, a)])
    ),
    dashboard: {
      totalSales: admin ? 'all' : sales ? 'own' : 'none',
      totalPurchases: admin || role === 'Purchase Staff',
      completeInventory: admin || role === 'Inventory Staff',
      assignedOrders: admin ? 'all' : sales ? 'own' : 'none',
      employeeActivities: admin ? 'all' : 'own',
      deliveryTracking: admin || role === 'Dispatch Manager' ? 'all' : driver ? 'assigned' : sales ? 'relevant' : 'none',
      financialReports: admin,
    },
  };
}