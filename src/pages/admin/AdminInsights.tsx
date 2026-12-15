import { NavLink } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import '../../styles/dashboard.css';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Package,
  Plus,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { loadSeller, printBill } from '../../services/printBill';

type Row = Record<string, any>;
type Props = { title: string; data: Record<string, Row[]>; staff: Row[]; business?: string };

const sum = (rows: Row[], key: string) =>
  rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
const money = (value: number) =>
  `₹${Math.round(value).toLocaleString('en-IN')}`;
const assigned = (user: Row) => String(user.locations || '').split(' | ').filter(Boolean);
const text = (value: unknown, fallback = '—') => String(value ?? '').trim() || fallback;
const isCancelled = (row: Row) => String(row.status || '').toLowerCase().includes('cancel');
const monthLabel = (date: Date) => date.toLocaleDateString('en-IN', { month: 'short' });

function getLastSixMonths(bills: Row[]) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: monthLabel(date),
      value: 0,
    };
  });

  bills.forEach((bill) => {
    if (isCancelled(bill) || !bill.date) return;
    const date = new Date(bill.date);
    if (Number.isNaN(date.getTime())) return;
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    const month = months.find((item) => item.key === key);
    if (month) month.value += Number(bill.total) || 0;
  });

  return months;
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'ochre',
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone?: 'ochre' | 'green' | 'blue' | 'red';
}) {
  return (
    <article className="aq-metric-card">
      <div className={`aq-metric-icon ${tone}`}><Icon size={19} /></div>
      <span className="aq-metric-label">{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function SectionHeading({
  title,
  subtitle,
  to,
  action = 'View all',
}: {
  title: string;
  subtitle: string;
  to?: string;
  action?: string;
}) {
  return (
    <div className="aq-section-heading">
      <div><h2>{title}</h2><p>{subtitle}</p></div>
      {to && <NavLink to={to}>{action}<ArrowRight size={14} /></NavLink>}
    </div>
  );
}

export default function AdminInsights({ title, data, staff, business = '' }: Props) {
  const list = (key: string) => data[key] || [];
  const stock = list('Inventory');
  const bills = list('Sales Orders');
  const activeBills = bills.filter((bill) => !isCancelled(bill));
  const deliveries = list('Dispatch Tracking');
  const customers = list('Business Partners').filter((partner) =>
    !['Supplier', 'Transporter'].includes(String(partner.type || ''))
  );
  const shops = list('Shops');
  const godowns = list('Godowns');
  const expenses = list('Expenses');
  const procurement = list('Procurement');
  const outstanding = sum(customers, 'outstanding');
  const stockValue = stock.reduce(
    (total, item) => total + (Number(item.quantity) || 0) * (Number(item.price) || 0),
    0,
  );
  const pendingDeliveries = deliveries.filter((item) =>
    !['delivered', 'cancelled'].includes(String(item.status || '').toLowerCase())
  );
  const completedDeliveries = deliveries.filter((item) =>
    String(item.status || '').toLowerCase() === 'delivered'
  );
  const lowStock = stock.filter((item) => {
    const status = String(item.status || '').toLowerCase();
    return status.includes('low') || status.includes('out') || Number(item.quantity) <= 0;
  });
  const pendingBills = bills.filter((bill) =>
    String(bill.status || '').toLowerCase().includes('pending')
  );
  const months = getLastSixMonths(activeBills);
  const maxMonth = Math.max(...months.map((month) => month.value), 1);
  const totalSales = sum(activeBills, 'total');
  const latestBills = [...bills]
    .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())
    .slice(0, 6);
  const categoryCounts = Object.entries(
    stock.reduce<Record<string, number>>((result, item) => {
      const category = text(item.category, 'Uncategorised');
      result[category] = (result[category] || 0) + 1;
      return result;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const maxCategory = Math.max(...categoryCounts.map(([, count]) => count), 1);

  const card = (key: string | number, heading: string, lines: string[]) => (
    <div className="sa-card" key={key}>
      <h3>{heading}</h3>
      {lines.map((line, index) => <p key={index}>{line}</p>)}
    </div>
  );
  const stats = (items: [string, string | number][]) => (
    <div className="sa-stats">
      {items.map(([label, value]) => (
        <div className="sa-card sa-stat" key={label}><span>{label}</span><b>{value}</b></div>
      ))}
    </div>
  );
  const grid = (cards: any[]) => <div className="sa-stats">{cards}</div>;

  if (title === 'Dashboard') {
    return (
      <div className="aq-dashboard">
        <header className="aq-dashboard-header">
          <div>
            <div className="aq-dashboard-eyebrow"><span /> BUSINESS OVERVIEW</div>
            <h1>Good day{business ? `, ${business}` : ''}</h1>
            <p>Here is what is happening across your distribution business.</p>
          </div>
          <div className="aq-dashboard-date"><CalendarDays size={16} />
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
          </div>
        </header>

        <section className="aq-metrics-grid" aria-label="Business summary">
          <MetricCard label="Total sales" value={money(totalSales)} detail={`${activeBills.length} active sales orders`} icon={Wallet} tone="green" />
          <MetricCard label="Sales orders" value={bills.length} detail={`${pendingBills.length} pending approval / payment`} icon={ShoppingCart} tone="ochre" />
          <MetricCard label="Inventory items" value={stock.length} detail={`${lowStock.length} low or out of stock`} icon={Boxes} tone={lowStock.length ? 'red' : 'blue'} />
          <MetricCard label="Pending deliveries" value={pendingDeliveries.length} detail={`${completedDeliveries.length} delivered`} icon={Truck} tone="blue" />
          <MetricCard label="Retailer outstanding" value={money(outstanding)} detail={`${customers.length} customers / retailers`} icon={Users} tone={outstanding > 0 ? 'red' : 'green'} />
          <MetricCard label="Stock value" value={money(stockValue)} detail="Based on recorded inventory cost" icon={Package} tone="ochre" />
        </section>

        <section className="aq-dashboard-main-grid">
          <article className="aq-panel aq-sales-chart">
            <SectionHeading title="Sales performance" subtitle="Sales value from recorded orders · last 6 months" />
            <div className="aq-chart-total"><strong>{money(totalSales)}</strong><span>All active orders</span></div>
            <div className="aq-bar-chart">
              {months.map((month) => (
                <div className="aq-bar-column" key={month.key}>
                  <div className="aq-bar-track">
                    <div className="aq-bar-fill" style={{ height: `${Math.max(month.value ? (month.value / maxMonth) * 100 : 0, month.value ? 5 : 0)}%` }} />
                  </div>
                  <b>{month.value ? money(month.value) : '—'}</b>
                  <span>{month.label}</span>
                </div>
              ))}
            </div>
            {!activeBills.some((bill) => bill.date) && (
              <p className="aq-chart-note">Add dated sales orders to see monthly sales performance.</p>
            )}
          </article>

          <article className="aq-panel aq-quick-panel">
            <SectionHeading title="Quick actions" subtitle="Jump into your daily operations" />
            <div className="aq-quick-actions">
              <NavLink to="/sales"><span className="aq-quick-icon"><Plus size={18} /></span><span><b>Create sales order</b><small>Prepare a customer bill</small></span><ArrowUpRight size={16} /></NavLink>
              <NavLink to="/procurement"><span className="aq-quick-icon"><ShoppingCart size={18} /></span><span><b>Record procurement</b><small>Add incoming purchases</small></span><ArrowUpRight size={16} /></NavLink>
              <NavLink to="/inventory"><span className="aq-quick-icon"><Boxes size={18} /></span><span><b>Manage inventory</b><small>Review stock availability</small></span><ArrowUpRight size={16} /></NavLink>
              <NavLink to="/tracking"><span className="aq-quick-icon"><Truck size={18} /></span><span><b>Track deliveries</b><small>Review dispatch progress</small></span><ArrowUpRight size={16} /></NavLink>
            </div>
          </article>
        </section>

        <section className="aq-dashboard-bottom-grid">
          <article className="aq-panel">
            <SectionHeading title="Recent sales orders" subtitle="Latest recorded customer transactions" to="/sales" action="All orders" />
            {latestBills.length ? (
              <div className="aq-table-wrap">
                <table className="aq-dashboard-table">
                  <thead><tr><th>Bill no.</th><th>Customer</th><th>Date</th><th>Amount</th><th>Status</th><th>Invoice</th></tr></thead>
                  <tbody>
                    {latestBills.map((bill) => (
                      <tr key={bill.id}>
                        <td><b>{text(bill.order)}</b></td>
                        <td>{text(bill.retailer)}</td>
                        <td>{bill.date ? new Date(bill.date).toLocaleDateString('en-IN') : '—'}</td>
                        <td className="aq-amount-cell">{money(Number(bill.total) || 0)}</td>
                        <td><span className={`aq-status ${isCancelled(bill) ? 'danger' : String(bill.status || '').toLowerCase().includes('pending') ? 'warning' : 'success'}`}>{text(bill.status, 'Recorded')}</span></td>
                        <td><button type="button" className="aq-print-btn" onClick={() => printBill([bill], loadSeller(bill.businessId, business))}>Print</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="aq-empty-state"><ShoppingCart size={22} /><b>No sales orders yet</b><span>Your latest customer orders will appear here.</span><NavLink to="/sales">Create your first order</NavLink></div>}
          </article>

          <article className="aq-panel aq-stock-panel">
            <SectionHeading title="Inventory by category" subtitle="Number of stock records" to="/inventory" />
            {categoryCounts.length ? (
              <div className="aq-category-list">
                {categoryCounts.slice(0, 6).map(([category, count]) => (
                  <div className="aq-category-row" key={category}>
                    <div><b>{category}</b><span>{count} {count === 1 ? 'item' : 'items'}</span></div>
                    <div className="aq-category-track"><i style={{ width: `${(count / maxCategory) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            ) : <div className="aq-empty-state compact"><Package size={20} /><span>No inventory records available.</span></div>}
            <div className="aq-stock-footer"><span>Stock locations</span><b>{shops.length} shops · {godowns.length} godowns</b></div>
          </article>
        </section>

        <section className="aq-dashboard-bottom-grid">
          <article className="aq-panel">
            <SectionHeading title="Needs attention" subtitle="Live checks from your ERP records" />
            <div className="aq-alert-list">
              {lowStock.length > 0 && (
                <NavLink to="/inventory" className="aq-alert-row warning">
                  <span className="aq-alert-icon"><AlertTriangle size={18} /></span>
                  <span><b>{lowStock.length} stock record{lowStock.length === 1 ? '' : 's'} need attention</b><small>{lowStock.slice(0, 2).map((item) => text(item.product)).join(', ')}{lowStock.length > 2 ? ` +${lowStock.length - 2} more` : ''}</small></span><ArrowUpRight size={16} />
                </NavLink>
              )}
              {pendingDeliveries.length > 0 && (
                <NavLink to="/tracking" className="aq-alert-row info">
                  <span className="aq-alert-icon"><Clock3 size={18} /></span>
                  <span><b>{pendingDeliveries.length} delivery{pendingDeliveries.length === 1 ? '' : 'ies'} still in progress</b><small>Review dispatch and delivered quantities</small></span><ArrowUpRight size={16} />
                </NavLink>
              )}
              {pendingBills.length > 0 && (
                <NavLink to="/sales" className="aq-alert-row warning">
                  <span className="aq-alert-icon"><ShoppingCart size={18} /></span>
                  <span><b>{pendingBills.length} sales order{pendingBills.length === 1 ? '' : 's'} pending</b><small>Check payment and order status</small></span><ArrowUpRight size={16} />
                </NavLink>
              )}
              {!lowStock.length && !pendingDeliveries.length && !pendingBills.length && (
                <div className="aq-all-clear"><CheckCircle2 size={20} /><span><b>You're all caught up</b><small>No pending stock, delivery, or sales-order alerts.</small></span></div>
              )}
            </div>
          </article>

          <article className="aq-panel aq-operations-panel">
            <SectionHeading title="Business activity" subtitle="Current operational snapshot" />
            <div className="aq-operation-stats">
              <div><span><Building2 size={16} /> Locations</span><b>{shops.length + godowns.length}</b><small>{shops.length} shops · {godowns.length} godowns</small></div>
              <div><span><Users size={16} /> Team members</span><b>{staff.length}</b><small>Staff accounts in this business</small></div>
              <div><span><ShoppingCart size={16} /> Procurement</span><b>{procurement.length}</b><small>{money(sum(procurement, 'total') || sum(procurement, 'amount'))} recorded</small></div>
              <div><span><Wallet size={16} /> Expenses</span><b>{expenses.length}</b><small>{money(sum(expenses, 'amount'))} recorded</small></div>
            </div>
          </article>
        </section>
      </div>
    );
  }

  if (title === 'Shops' || title === 'Godowns') {
    const prefix = title.slice(0, -1);
    return <div className="sa-stats">{list(title).map((place) => {
      const name = `${prefix}: ${place.name}`;
      const sold = bills.filter((bill) => bill.location === name);
      return card(place.id, place.name, [
        `${place.address || 'No address'}, ${place.city || ''}`,
        `Manager: ${place.manager || '-'} · ${place.phone || '-'}`,
        `Staff: ${staff.filter((user) => assigned(user).includes(name)).map((user) => user.name).join(', ') || 'None'}`,
        ...(prefix === 'Shop' ? [`Bills: ${sold.length} · ${money(sum(sold, 'total'))}`] : []),
        ...stock.filter((item) => item.location === name).map((item) => `${item.product} (${item.brand || '-'}): ${item.quantity} ${item.unit}`),
      ]);
    })}</div>;
  }

  if (title === 'User Management')
    return grid(staff.map((user) => card(user.id, user.name, [
      `${user.role} · ${user.email || user.phone} · ${user.status}`,
      `Works at: ${assigned(user).join(', ') || 'Not assigned'}`,
      ...Object.entries((user.permissions || {}) as Record<string, string>).map(
        ([module, flags]) => `${module}: ${[...flags].map((flag) => ({ v: 'View', c: 'Add', e: 'Edit', d: 'Delete' }[flag] || flag)).join(', ')}`,
      ),
    ])));

  if (title === 'Business Partners')
    return grid(list(title).map((customer) => {
      const own = bills.filter((bill) => bill.retailer === customer.name);
      return card(customer.id, customer.name, [
        [customer.type, customer.phone, customer.gstNumber ? `GST ${customer.gstNumber}` : '', [customer.address, customer.city].filter(Boolean).join(', ') || 'No address'].filter(Boolean).join(' · '),
        `Total sales: ${money(sum(own, 'total'))} · Outstanding: ${money(Number(customer.outstanding) || 0)}`,
        ...own.map((bill) => `${bill.date}: ${bill.product}, ${bill.quantity} (bill ${bill.order})`),
      ]);
    }));

  if (title === 'Inventory')
    return <>{stats([['Stock entries', stock.length], ['Stock value', money(stockValue)], ['Low / out of stock', lowStock.length]])}<p><NavLink to="/procurement">Record a purchase</NavLink></p><p><NavLink to="/stock-transfers">Transfer stock between locations</NavLink></p></>;

  if (title === 'Sales Orders')
    return <>{stats([['Total bills', bills.length], ['Total amount', money(totalSales)], ['Pending bills', pendingBills.length]])}<div className="sa-card"><h3>Print a bill</h3>{bills.length === 0 ? <p>No bills yet.</p> : bills.map((bill) => <p key={bill.id}>{bill.order} · {bill.retailer} · {money(Number(bill.total) || 0)} <button type="button" className="text-btn" onClick={() => printBill([bill], loadSeller(bill.businessId, business))}>Print</button></p>)}</div></>;

  if (title === 'Dispatch Tracking')
    return grid([...new Set([...list('Shops').map((place) => `Shop: ${place.name}`), ...list('Godowns').map((place) => `Godown: ${place.name}`)])].map((place) => {
      const here = deliveries.filter((delivery) => delivery.location === place);
      return card(place, place, [`Deliveries: ${here.length}`, `Completed: ${here.filter((delivery) => delivery.status === 'Delivered').length}`, `Quantity delivered: ${sum(here, 'delivered')}`]);
    }));

  return null;
}
