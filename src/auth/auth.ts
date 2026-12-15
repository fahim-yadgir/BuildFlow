import type { RoleName } from '../rbac/rbac';

export type UserRecord = Record<string, any>;

export const phoneKey = (v: unknown) => String(v ?? '').replace(/\D/g, '').slice(-10);

export async function hashPassword(password: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const hasSuperAdmin = (users: UserRecord[]) => users.some((u) => u.role === 'Super Admin' && u.passwordHash);

export const today = () => new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
export const isExpired = (u: UserRecord) => !!u.endDate && u.endDate < today();

// Staff lose access when their client is blocked or removed
const clientBlocked = (users: UserRecord[], u: UserRecord) =>
  !!u.ownerEmail && u.role !== 'Administrator' &&
  !users.some((a) => a.role === 'Administrator' && a.status !== 'Inactive' && !isExpired(a) && (a.email || a.phone) === u.ownerEmail);

export type LoginResult = { user: UserRecord } | { error: string };

export async function authenticate(users: UserRecord[], login: string, password: string): Promise<LoginResult> {
  const id = login.trim().toLowerCase();
  const isEmail = id.includes('@');
  const user = users.find((u) =>
    isEmail ? String(u.email ?? '').toLowerCase() === id : phoneKey(id).length === 10 && phoneKey(u.phone) === phoneKey(id)
  );
  if (!user || !user.passwordHash || user.passwordHash !== (await hashPassword(password))) {
    return { error: 'Incorrect email/mobile number or password' };
  }
  // The password is right, so it is safe to explain why this account cannot sign in
  if (user.status === 'Inactive') return { error: 'This account is blocked. Please contact your administrator' };
  if (clientBlocked(users, user)) return { error: 'Your business account is blocked or its subscription has ended. Please contact your administrator' };
  if (isExpired(user)) return { error: `Your subscription ended on ${user.endDate}. Please ask the Super Admin to renew it` };
  return { user };
}

export function findSession(users: UserRecord[], id: string) {
  const u = users.find((x) => String(x.id) === id && x.passwordHash && x.status !== 'Inactive' && !clientBlocked(users, x) && !isExpired(x));
  return u ? { id: u.id as number, name: u.name as string, email: (u.email || u.phone) as string, role: u.role as RoleName, permissions: u.permissions as Record<string, string> | undefined } : null;
}