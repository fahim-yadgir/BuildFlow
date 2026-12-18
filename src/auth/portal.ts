import { isOwnerRole } from '../rbac/rbac';

// Each kind of user has its own web address: /super-admin, /admin (Owner) and /staff (Staff)
export const PORTALS = { 'super-admin': 'Super Admin', admin: 'Owner', staff: 'Staff' } as const;

export type Portal = keyof typeof PORTALS;

export const portalOf = (role: string): Portal =>
  role === 'Super Admin' ? 'super-admin' : isOwnerRole(role) ? 'admin' : 'staff';

// The portal named in the address bar, empty on the plain site address
export const portal: Portal | '' =
  (Object.keys(PORTALS) as Portal[]).find((p) => window.location.pathname.split('/')[1] === p) ?? '';
