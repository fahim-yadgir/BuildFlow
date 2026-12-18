import { type Row } from '../lib/schema';
import { canAccessRoute, canPerformAction, type RoleName } from '../rbac/rbac';

export type Severity = 'danger' | 'warning' | 'info';

export type Notice = {
  id: string; // stable, so a notice stays "read" until its situation changes
  severity: Severity;
  label: string;
  detail: string;
  path: string;
};

const money = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const todayKey = () => new Date().toLocaleDateString('en-CA');
const closed = (status: unknown) => ['delivered', 'cancelled', 'completed'].includes(String(status || '').toLowerCase());

// Alerts are worked out from the records the person is allowed to see, so staff only get what concerns them
export function buildNotices(records: Record<string, Row[]>, partners: Row[], role: RoleName, locations: string[] | null = null): Notice[] {
  const today = todayKey();
  const list = (name: string) => records[name] || [];
  const out: Notice[] = [];

  // Credit limit crossed
  partners
    .filter((p) => (Number(p.creditLimit) || 0) > 0 && (Number(p.receivable) || 0) > Number(p.creditLimit) && !['Architect', 'Broker'].includes(String(p.type || '')))
    .slice(0, 5)
    .forEach((p) =>
      out.push({
        id: `credit:${p.id}:${Math.round(Number(p.receivable))}`,
        severity: 'danger',
        label: `Credit limit exceeded: ${p.name}`,
        detail: `Outstanding ${money(Number(p.receivable))} against limit ${money(Number(p.creditLimit))}`,
        path: '/credit',
      }),
    );

  // Deliveries that should already have happened
  list('Delivery Scheduling')
    .filter((d) => d.date && String(d.date) < today && !closed(d.status))
    .slice(0, 5)
    .forEach((d) =>
      out.push({
        id: `late:${d.id}:${d.status}`,
        severity: 'danger',
        label: `Delivery overdue: ${d.delivery || d.order || d.id}`,
        detail: `${d.retailer || 'Customer'} · was due ${d.date}${d.driver ? ` · ${d.driver}` : ''}`,
        path: '/schedule',
      }),
    );

  // Deliveries planned for today
  list('Delivery Scheduling')
    .filter((d) => d.date === today && !closed(d.status))
    .slice(0, 5)
    .forEach((d) =>
      out.push({
        id: `today:${d.id}:${d.status}`,
        severity: 'info',
        label: `Delivery today: ${d.delivery || d.order || d.id}`,
        detail: `${d.retailer || 'Customer'}${d.window ? ` · ${d.window}` : ''}${d.driver ? ` · ${d.driver}` : ''}`,
        path: '/schedule',
      }),
    );

  // Dispatches on the road or waiting
  list('Dispatch Tracking')
    .filter((d) => !closed(d.status))
    .slice(0, 5)
    .forEach((d) =>
      out.push({
        id: `dispatch:${d.id}:${d.status}`,
        severity: 'info',
        label: `Dispatch ${String(d.status || 'pending').toLowerCase()}: ${d.reference || d.id}`,
        detail: `${d.retailer || 'Customer'} · Driver ${d.driver || 'unassigned'}`,
        path: '/tracking',
      }),
    );

  // Stock running out
  list('Inventory')
    .filter((s) => Number(s.quantity) <= 0 || String(s.status || '').toLowerCase().includes('low'))
    .slice(0, 5)
    .forEach((s) =>
      out.push({
        id: `stock:${s.id}:${s.quantity}`,
        severity: 'warning',
        label: `${Number(s.quantity) <= 0 ? 'Out of stock' : 'Low stock'}: ${s.product}`,
        detail: `${s.quantity} ${s.unit || ''} at ${s.location || 'depot'}`,
        path: '/products',
      }),
    );

  // Orders waiting
  list('Sales Orders')
    .filter((o) => String(o.status || '') === 'Pending')
    .slice(0, 3)
    .forEach((o) =>
      out.push({
        id: `order:${o.id}`,
        severity: 'warning',
        label: `Pending order: ${o.order}`,
        detail: `${o.retailer || 'Customer'}`,
        path: '/sales',
      }),
    );

  // Stock requests: the supplying location has to act, the requesting one hears the answer
  const supplies = (r: Row) => !locations || locations.includes(r.from);
  const asked = (r: Row) => !locations || locations.includes(r.to);
  if (canPerformAction(role, 'edit', 'Stock Requests')) {
    list('Stock Requests')
      .filter((r) => r.status === 'Pending' && supplies(r))
      .slice(0, 5)
      .forEach((r) =>
        out.push({
          id: `req:${r.id}`,
          severity: 'warning',
          label: `Stock request ${r.requestNo}: ${r.product}`,
          detail: `${r.to} needs ${r.quantity} ${r.unit || ''} from ${r.from}`,
          path: '/stock-requests',
        }),
      );
  }
  const weekAgo = new Date(Date.now() - 7 * 86400000).toLocaleDateString('en-CA');
  list('Stock Requests')
    .filter((r) => ['Sent', 'Rejected'].includes(r.status) && asked(r) && String(r.handledDate || '') >= weekAgo)
    .slice(0, 5)
    .forEach((r) =>
      out.push({
        id: `reqdone:${r.id}:${r.status}`,
        severity: r.status === 'Rejected' ? 'danger' : 'info',
        label: `Stock request ${r.requestNo} ${r.status === 'Sent' ? 'sent' : 'rejected'}`,
        detail: r.status === 'Sent' ? `${r.sentQty} ${r.unit || ''} ${r.product} on the way from ${r.from}` : `${r.product} · ${r.handledNote || 'no reason given'}`,
        path: '/stock-requests',
      }),
    );

  // Retailer visits
  list('Retailer Visits')
    .filter((v) => v.status === 'Planned' && v.date && String(v.date) <= today)
    .slice(0, 5)
    .forEach((v) =>
      out.push({
        id: `visit:${v.id}:${v.date}`,
        severity: v.date < today ? 'danger' : 'info',
        label: v.date < today ? `Visit overdue: ${v.retailer}` : `Visit today: ${v.retailer}`,
        detail: `${v.purpose || 'Visit'}${v.location ? ` · ${v.location}` : ''}`,
        path: '/visits',
      }),
    );

  const rank: Record<Severity, number> = { danger: 0, warning: 1, info: 2 };
  return out.filter((n) => canAccessRoute(role, n.path)).sort((a, b) => rank[a.severity] - rank[b.severity]);
}