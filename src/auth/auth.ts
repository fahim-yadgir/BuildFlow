
import type { RoleName } from '../rbac/rbac';

export type UserRecord = {
  id: string | number;
  name: string;
  email?: string;
  phone?: string;
  role: RoleName | string;
  status?: string;
  passwordHash?: string;
  ownerEmail?: string;
  businessId?: string | number;
  locations?: string | string[];
  permissions?: Record<string, string>;
  department?: string;
  endDate?: string;
  [key: string]: any;
};

export type AuthenticatedUser = {
  id: string | number;
  name: string;
  email: string;
  phone?: string;
  role: RoleName;
  businessId?: string | number;
  ownerEmail?: string;
  locations: string[];
  permissions?: Record<string, string>;
  department?: string;
};

export const phoneKey = (value: unknown) =>
  String(value ?? '').replace(/\D/g, '').slice(-10);

export async function hashPassword(password: string) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(password)
  );

  return Array.from(
    new Uint8Array(bytes),
    (byte) => byte.toString(16).padStart(2, '0')
  ).join('');
}

export const hasSuperAdmin = (users: UserRecord[]) =>
  users.some(
    (user) =>
      user.role === 'Super Admin' &&
      Boolean(user.passwordHash)
  );

export const today = () =>
  new Date().toLocaleDateString('en-CA');

export const isExpired = (user: UserRecord) =>
  Boolean(user.endDate && user.endDate < today());

const clientBlocked = (
  users: UserRecord[],
  user: UserRecord
) => {
  if (
    !user.ownerEmail ||
    user.role === 'Administrator' ||
    user.role === 'Super Admin'
  ) {
    return false;
  }

  return !users.some((admin) => {
    const adminIdentifier = String(
      admin.email || admin.phone || ''
    ).toLowerCase();

    return (
      admin.role === 'Administrator' &&
      admin.status !== 'Inactive' &&
      !isExpired(admin) &&
      adminIdentifier === String(user.ownerEmail).toLowerCase()
    );
  });
};

export type LoginResult =
  | { user: UserRecord }
  | { error: string };

export async function authenticate(
  users: UserRecord[],
  login: string,
  password: string
): Promise<LoginResult> {
  const identifier = login.trim().toLowerCase();
  const isEmail = identifier.includes('@');

  const user = users.find((candidate) => {
    if (isEmail) {
      return (
        String(candidate.email ?? '').toLowerCase() ===
        identifier
      );
    }

    const enteredPhone = phoneKey(identifier);

    return (
      enteredPhone.length === 10 &&
      phoneKey(candidate.phone) === enteredPhone
    );
  });

  if (
    !user ||
    !user.passwordHash ||
    user.passwordHash !== (await hashPassword(password))
  ) {
    return {
      error: 'Incorrect email/mobile number or password.',
    };
  }

  if (user.status === 'Inactive') {
    return {
      error:
        'This account is inactive. Please contact your administrator.',
    };
  }

  if (clientBlocked(users, user)) {
    return {
      error:
        'Your business account is blocked or its subscription has ended.',
    };
  }

  if (isExpired(user)) {
    return {
      error: `Your subscription ended on ${user.endDate}. Please contact the Super Admin.`,
    };
  }

  return { user };
}

function normalizeLocations(
  locations: string | string[] | undefined
): string[] {
  if (Array.isArray(locations)) {
    return locations.map(String).filter(Boolean);
  }

  if (!locations) return [];

  return String(locations)
    .split(/[|,]/)
    .map((location) => location.trim())
    .filter(Boolean);
}

export function findSession(
  users: UserRecord[],
  id: string
): AuthenticatedUser | null {
  const user = users.find(
    (candidate) =>
      String(candidate.id) === String(id) &&
      Boolean(candidate.passwordHash) &&
      candidate.status !== 'Inactive' &&
      !clientBlocked(users, candidate) &&
      !isExpired(candidate)
  );

  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    email: String(user.email || user.phone || ''),
    phone: user.phone,
    role: user.role as RoleName,
    businessId: user.businessId,
    ownerEmail: user.ownerEmail,
    locations: normalizeLocations(user.locations),
    permissions: user.permissions,
    department: user.department,
  };
}
