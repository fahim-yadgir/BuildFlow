import { NavLink } from 'react-router-dom';
import { printBill } from '../../services/printBill';

type Row = Record<string, any>;
type Props = { title: string; data: Record<string, Row[]>; staff: Row[]; business?: string };

const sum = (rows: Row[], key: string) => Math.round(rows.reduce((n, r) => n + (Number(r[key]) || 0), 0) * 100) / 100;
const money = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const ACTIONS: Record<string, string> = { v: 'View', c: 'Add', e: 'Edit', d: 'Delete' };
const assigned = (u: Row) => String(u.locations || '').split(' | ').filter(Boolean);

export default function AdminInsights({ title, data, staff, business = '' }: Props) {
  const list = (key: string) => data[key] || [];
  const stock = list('Inventory');
  const bills = list('Sales Orders');
  const deliveries = list('Dispatch Tracking');
  const places = [...list('Shops').map((r) => `Shop: ${r.name}`), ...list('Godowns').map((r) => `Godown: ${r.name}`)];
  const card = (key: string | number, heading: string, lines: string[]) => (
    <div className="sa-card" key={key}>
      <h3>{heading}</h3>
      {lines.map((line, i) => <p key={i}>{line}</p>)}
    </div>
  );
  const stats = (items: [string, string | number][]) => (
    <div className="sa-stats">{items.map(([label, value]) => <div className="sa-card sa-stat" key={label}><span>{label}</span><b>{value}</b></div>)}</div>
  );
  const grid = (cards: React.ReactNode[]) => <div className="sa-stats">{cards}</div>;

  if (title === 'Dashboard')
    return (
      <>
        <h1>Dashboard</h1>
        {stats([
          ['My shops', list('Shops').length], ['My godowns', list('Godowns').length], ['Staff', staff.length],
          ['Products in stock', new Set(stock.map((r) => r.product)).size], ['Bills', bills.length], ['Sales', money(sum(bills, 'total'))],
          ['Deliveries', deliveries.length], ['Customers', list('Business Partners').length],
        ])}
      </>
    );

  if (title === 'Shops' || title === 'Godowns') {
    const prefix = title.slice(0, -1);
    return grid(list(title).map((p) => {
      const name = `${prefix}: ${p.name}`;
      const sold = bills.filter((b) => b.location === name);
      return card(p.id, p.name, [
        `${p.address || 'No address'}, ${p.city || ''}`,
        `Manager: ${p.manager || '-'} · ${p.phone || '-'}`,
        `Staff: ${staff.filter((u) => assigned(u).includes(name)).map((u) => u.name).join(', ') || 'None'}`,
        ...(prefix === 'Shop' ? [`Bills: ${sold.length} · ${money(sum(sold, 'total'))}`] : []),
        ...stock.filter((s) => s.location === name).map((s) => `${s.product} (${s.brand || '-'}): ${s.quantity} ${s.unit}`),
      ]);
    }));
  }

  if (title === 'User Management')
    return grid(staff.map((u) =>
      card(u.id, u.name, [
        `${u.role} · ${u.email || u.phone} · ${u.status}`,
        `Works at: ${assigned(u).join(', ') || 'Not assigned'}`,
        ...Object.entries((u.permissions || {}) as Record<string, string>).map(
          ([m, flags]) => `${m}: ${[...flags].map((f) => ACTIONS[f]).filter(Boolean).join(', ')}`
        ),
      ])
    ));

  if (title === 'Business Partners')
    return grid(list(title).map((c) => {
      const own = bills.filter((b) => b.retailer === c.name);
      return card(c.id, c.name, [
        [c.type, c.phone, c.gstNumber ? `GST ${c.gstNumber}` : '', [c.address, c.city].filter(Boolean).join(', ') || 'No address'].filter(Boolean).join(' · '),
        `Total purchase: ${money(sum(own, 'total'))} · Outstanding: ${money(Number(c.outstanding) || 0)}`,
        ...own.map((b) => `${b.date}: ${b.product}, ${b.quantity} (bill ${b.order})`),
      ]);
    }));

  if (title === 'Inventory')
    return (
      <>
        {stats([['Stock entries', stock.length], ['Stock value', money(stock.reduce((n, s) => n + (Number(s.quantity) || 0) * (Number(s.price) || 0), 0))]])}
        <p><NavLink to="/procurement">Record a purchase</NavLink></p>
        <p><NavLink to="/stock-transfers">Transfer stock between locations</NavLink></p>
      </>
    );

  if (title === 'Sales Orders')
    return (
      <>
        {stats([['Total bills', bills.length], ['Total amount', money(sum(bills, 'total'))], ['Pending bills', bills.filter((b) => b.status === 'Pending').length]])}
        <div className="sa-card">
          <h3>Print a bill</h3>
          {bills.length === 0 ? <p>No bills yet.</p> : bills.map((b) => (
            <p key={b.id}>
              {b.order} · {b.retailer} · {money(Number(b.total) || 0)}{' '}
              <button type="button" className="text-btn" onClick={() => printBill([b], { name: business })}>Print</button>
            </p>
          ))}
        </div>
      </>
    );

  if (title === 'Dispatch Tracking')
    return grid(places.map((p) => {
      const here = deliveries.filter((d) => d.location === p);
      return card(p, p, [`Deliveries: ${here.length}`, `Completed: ${here.filter((d) => d.status === 'Delivered').length}`, `Quantity delivered: ${sum(here, 'delivered')}`]);
    }));

  return null;
}