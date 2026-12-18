import { isExpired, today, type UserRecord } from '../../auth/auth';

export const PLANS = ['Basic', 'Standard', 'Premium'];
export const CYCLES: Record<string, number> = { Monthly: 1, Quarterly: 3, 'Half yearly': 6, Yearly: 12 };
export const MODES = ['UPI', 'Cash', 'Bank transfer', 'Cheque', 'Card'];
export type Payment = {
  id: number; clientId: string | number; business: string; plan: string; cycle: string;
  kind: 'New' | 'Renewal'; amount: number; mode: string; date: string; from: string; to: string;
};

// Payments are kept on the Super Admin's record, so income history stays even if a client is deleted
export const paymentsOf = (me: UserRecord): Payment[] => me.payments ?? [];
// The price is typed by the Super Admin. This suggests what the client paid last for the same plan and cycle
export const lastAmount = (me: UserRecord, clientId: string | number, plan: string, cycle: string) =>
  paymentsOf(me).filter((p) => p.clientId === clientId && p.plan === plan && p.cycle === cycle).pop()?.amount;

export const clientsOf = (users: UserRecord[]) => users.filter((u) => u.role === 'Owner' || u.role === 'Administrator');
export const keyOf = (u: UserRecord) => u.email || u.phone;
export const staffOf = (users: UserRecord[], c: UserRecord) => users.filter((u) => u.ownerEmail === keyOf(c));
export const daysLeft = (end = today()) => Math.round((Date.parse(end) - Date.parse(today())) / 86400000);
export const statusOf = (c: UserRecord) => (c.status === 'Inactive' ? 'Blocked' : isExpired(c) ? 'Expired' : 'Active');

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const total = (list: Payment[]) => list.reduce((n, p) => n + p.amount, 0);

const iso = (d: Date) => d.toISOString().slice(0, 10);

export const nextDay = (date: string) => iso(new Date(Date.parse(date) + 86400000));

// Last day of a period that starts on `from`: 31 Jan + 1 month ends on the last day of February
export function periodEnd(from: string, cycle: string) {
  const [y, m, d] = from.split('-').map(Number);
  const month = m - 1 + (CYCLES[cycle] || 1);
  const lastDay = new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
  const same = Date.UTC(y, month, Math.min(d, lastDay));
  return iso(new Date(d > lastDay ? same : same - 86400000));
}

// A renewal starts after the current period, or today if that period is over
export const renewFrom = (c: UserRecord) => (c.endDate && c.endDate >= today() ? nextDay(c.endDate) : today());

export function monthKey(offset: number) {
  const [y, m] = today().split('-').map(Number);
  return iso(new Date(Date.UTC(y, m - 1 + offset, 1))).slice(0, 7);
}

export const monthName = (key: string) =>
  new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });

// Indian financial year, April to March
export function financialYear(offset = 0): [string, string] {
  const [y, m] = today().split('-').map(Number);
  const start = (m >= 4 ? y : y - 1) + offset;
  return [`${start}-04-01`, `${start + 1}-03-31`];
}

// Monthly value of the subscriptions running today
export const monthlyRecurring = (users: UserRecord[], payments: Payment[]) =>
  clientsOf(users).filter((c) => statusOf(c) === 'Active').reduce((sum, c) => {
    const now = payments.filter((p) => p.clientId === c.id && p.from <= today() && p.to >= today()).pop();
    return sum + (now ? now.amount / (CYCLES[now.cycle] || 1) : 0);
  }, 0);

export function downloadCsv(name: string, rows: unknown[][]) {
  // prefix formula characters so a spreadsheet treats them as text
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  a.download = name;
  a.click();
}

// Shop and godown limits of each plan. Staff accounts are never limited
export const STANDARD_SITES = 7;

export function limitText(c: UserRecord) {
  if (c.plan === 'Standard') return `${STANDARD_SITES} shops + godowns`;
  if (c.plan === 'Premium') return c.siteLimit ? `${c.siteLimit} shops + godowns` : 'No shop or godown limit';
  return '1 shop and 1 godown';
}

// Returns why this client cannot add another shop or godown, or '' when they can
export function limitReached(c: UserRecord, adding: 'Shops' | 'Godowns', shops: number, godowns: number) {
  const plan = c.plan || 'Basic';
  if (plan === 'Basic') {
    const full = (adding === 'Shops' ? shops : godowns) >= 1;
    return full ? `Your Basic plan does not permit more than 1 ${adding === 'Shops' ? 'shop' : 'godown'}` : '';
  }
  const max = plan === 'Standard' ? STANDARD_SITES : Number(c.siteLimit) || Infinity;
  return shops + godowns >= max ? `Your ${plan} plan does not permit more than ${max} shops and godowns in total` : '';
}