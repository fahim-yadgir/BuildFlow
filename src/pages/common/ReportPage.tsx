import { useState } from 'react';
import { type Row, money } from '../../lib/schema';
import { Download, Printer } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { type RoleName, canPerformAction } from '../../rbac/rbac';
import { withBalances } from '../../services/ledger';
import { isCustomer } from '../../services/parties';
import { downloadCsv } from '../superadmin/subscription';

const TABS = [
  { id: 'management', label: 'Management' },
  { id: 'shopwise', label: 'Shop-wise' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'sales', label: 'Sales' },
  { id: 'creditnotes', label: 'Credit Notes' },
  { id: 'outstanding', label: 'Retailer Outstanding' },
  { id: 'dispatch', label: 'Dispatch' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'transport', label: 'Transport' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const PALETTE = ['#2454d5', '#168db5', '#16835d', '#c58a22', '#d04444', '#7a5af8', '#8792a2'];
const num = (v: unknown) => Number(v) || 0;
const short = (n: number) =>
  Math.abs(n) >= 1e7 ? `${(n / 1e7).toFixed(1)}Cr` : Math.abs(n) >= 1e5 ? `${(n / 1e5).toFixed(1)}L` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(0)}k` : String(Math.round(n));
const monthLabel = (key: string) => {
  const [y, m] = key.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleString('en-IN', { month: 'short', year: '2-digit' });
};
const axis = { fill: 'var(--color-text-secondary)', fontSize: 12 };

export default function ReportPage({
  records,
  allRecords,
  businessId,
  title,
  role,
  notify,
}: {
  records: Record<string, Row[]>;
  allRecords: Record<string, Row[]>;
  businessId: unknown;
  title: string;
  role: RoleName;
  notify: (s: string) => void;
}) {
  const [tab, setTab] = useState<TabId>('management');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [shop, setShop] = useState('');
  const canExport = canPerformAction(role, 'export', title);

  const inRange = (row: Row) => {
    const d = String(row.date || '');
    if (!d) return true;
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };

  const inShop = (row: Row) => !shop || row.location === shop;
  const fit = (row: Row) => inRange(row) && inShop(row);

  // Every shop / godown the owner has, plus any location that already appears in the data
  const locationNames = Array.from(
    new Set([
      ...(records.Shops || []).map((r) => `Shop: ${r.name}`),
      ...(records.Godowns || []).map((r) => `Godown: ${r.name}`),
      ...['Sales Orders', 'Procurement', 'Expenses', 'Inventory', 'Dispatch Tracking', 'Transportation'].flatMap((m) =>
        (records[m] || []).map((r) => String(r.location || '')).filter(Boolean),
      ),
    ]),
  );

  const sales = (records['Sales Orders'] || []).filter((r) => r.status !== 'Cancelled' && fit(r));
  const creditNotes = (records['Credit Notes'] || []).filter(fit);
  const purchases = (records.Procurement || []).filter((r) => r.status !== 'Cancelled' && fit(r));
  const expenses = (records.Expenses || []).filter(fit);
  const inventory = (records.Inventory || []).filter(inShop);
  const dispatches = (records['Dispatch Tracking'] || []).filter(fit);
  const transports = (records.Transportation || []).filter(fit);
  const customers = withBalances(allRecords, businessId).filter(isCustomer);

  const grossSales = sales.reduce((a, r) => a + (Number(r.total) || 0), 0);
  // A credit note lowers sales. It is neither income nor expense
  const totalCredit = creditNotes.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const totalSales = grossSales - totalCredit;
  const totalPurchases = purchases.reduce((a, r) => a + (Number(r.total) || Number(r.amount) || 0), 0);
  // Purchase bills and freight are shown on their own lines, so they are not counted again here
  const totalExpenses = expenses.filter((r) => !r.billId && !r.transportId).reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const totalFreight = transports.reduce((a, r) => a + (Number(r.freight) || 0), 0);
  const totalOutstanding = customers.reduce((a, c) => a + Math.max(0, Number(c.receivable) || 0), 0);
  const stockValue = inventory.reduce((a, r) => a + (Number(r.quantity) || 0) * (Number(r.price) || 0), 0);

  // ---- Shop-wise figures (same rules as the totals above) ----
  const ownExpense = (r: Row) => !r.billId && !r.transportId;
  const shopRows = locationNames
    .filter((loc) => !shop || loc === shop)
    .map((loc) => {
      const at = (r: Row) => r.location === loc;
      const gross = sales.filter(at).reduce((a, r) => a + num(r.total), 0);
      const credit = creditNotes.filter(at).reduce((a, r) => a + num(r.amount), 0);
      const orders = new Set(sales.filter(at).map((r) => r.order || r.orderId)).size;
      const purchase = purchases.filter(at).reduce((a, r) => a + (num(r.total) || num(r.amount)), 0);
      const expense = expenses.filter((r) => at(r) && ownExpense(r)).reduce((a, r) => a + num(r.amount), 0);
      const freight = transports.filter(at).reduce((a, r) => a + num(r.freight), 0);
      const stock = inventory.filter(at).reduce((a, r) => a + num(r.quantity) * num(r.price), 0);
      const net = gross - credit;
      return { loc, orders, net, purchase, expense, freight, stock, margin: net - purchase - expense - freight };
    })
    .filter((r) => r.orders || r.net || r.purchase || r.expense || r.freight || r.stock);

  // ---- Chart data ----
  const monthly = new Map<string, { sales: number; purchases: number; expenses: number }>();
  const bump = (d: unknown, k: 'sales' | 'purchases' | 'expenses', v: number) => {
    const key = String(d || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) return;
    const m = monthly.get(key) || { sales: 0, purchases: 0, expenses: 0 };
    m[k] += v;
    monthly.set(key, m);
  };
  sales.forEach((r) => bump(r.date, 'sales', num(r.total)));
  creditNotes.forEach((r) => bump(r.date, 'sales', -num(r.amount)));
  purchases.forEach((r) => bump(r.date, 'purchases', num(r.total) || num(r.amount)));
  expenses.filter(ownExpense).forEach((r) => bump(r.date, 'expenses', num(r.amount)));
  const monthData = Array.from(monthly.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([key, v]) => ({ month: monthLabel(key), Sales: v.sales, Purchases: v.purchases, Expenses: v.expenses }));

  const group = (rows: Row[], keyOf: (r: Row) => string, valOf: (r: Row) => number) => {
    const m = new Map<string, number>();
    rows.forEach((r) => m.set(keyOf(r), (m.get(keyOf(r)) || 0) + valOf(r)));
    return Array.from(m, ([name, value]) => ({ name, value })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
  };
  const expenseData = group(expenses.filter(ownExpense), (r) => String(r.category || 'Other'), (r) => num(r.amount));
  const productData = group(sales, (r) => String(r.product || 'Unknown'), (r) => num(r.total)).slice(0, 6);
  const dueData = customers
    .map((c) => ({ name: String(c.name), value: num(c.receivable) }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  const shopChart = shopRows.map((r) => ({ shop: r.loc.replace(/^(Shop|Godown): /, ''), Sales: r.net, Purchases: r.purchase, Expenses: r.expense + r.freight }));

  const tip = { formatter: (v: unknown) => money(Number(v)), contentStyle: { background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 8 } };
  const empty = <p className="empty-table" style={{ padding: 40, textAlign: 'center' }}>No data for the selected filters.</p>;

  const getTableData = (): { headers: string[]; rows: Array<Array<string | number>> } => {
    switch (tab) {
      case 'shopwise':
        return {
          headers: ['Shop / Location', 'Orders', 'Net Sales Value', 'Procurement Value', 'Expenses Amount', 'Freight Cost', 'Stock Valuation', 'Sales Less Costs'],
          rows: [
            ...shopRows.map((r) => [r.loc, r.orders, r.net, r.purchase, r.expense, r.freight, r.stock, r.margin]),
            ...(shopRows.length > 1
              ? [['Total', shopRows.reduce((a, r) => a + r.orders, 0), ...(['net', 'purchase', 'expense', 'freight', 'stock', 'margin'] as const).map((k) => shopRows.reduce((a, r) => a + r[k], 0))]]
              : []),
          ],
        };
      case 'inventory':
        return {
          headers: ['Product', 'Brand', 'Category', 'Location', 'Quantity', 'Unit', 'Status'],
          rows: inventory.map((r) => [r.product, r.brand || '—', r.category || '—', r.location || '—', Number(r.quantity) || 0, r.unit || '', r.status || '—']),
        };
      case 'sales':
        return {
          headers: ['Order No', 'Date', 'Customer', 'Product', 'Qty', 'Total', 'Status'],
          rows: sales.map((r) => [r.order || r.orderId, r.date, r.retailer || r.partnerName, r.product || '—', `${r.quantity || 0} ${r.unit || ''}`, Number(r.total) || 0, r.status]),
        };
      case 'creditnotes':
        return {
          headers: ['Note No', 'Date', 'Customer', 'Invoice', 'Reason', 'Amount'],
          rows: creditNotes.map((r) => [r.noteNo, r.date, r.partyName, r.order || '—', r.reason, Number(r.amount) || 0]),
        };
      case 'outstanding':
        return {
          headers: ['Customer', 'Category', 'City', 'Credit Limit', 'Outstanding', 'Available Credit'],
          rows: customers.map((c) => [c.name, c.type || 'Retailer', c.city || '—', Number(c.creditLimit) || 0, Number(c.receivable) || 0, (Number(c.creditLimit) || 0) - (Number(c.receivable) || 0)]),
        };
      case 'dispatch':
        return {
          headers: ['Reference', 'Order', 'Customer', 'Driver', 'Ordered', 'Dispatched', 'Delivered', 'Short/Excess', 'Status'],
          rows: dispatches.map((d) => [d.reference, d.order, d.retailer, d.driver || '—', d.ordered || 0, d.dispatched || 0, d.delivered || 0, d.short || 0, d.status]),
        };
      case 'expenses':
        return {
          headers: ['Date', 'Category', 'Location', 'Mode', 'Description', 'Amount'],
          rows: expenses.map((e) => [e.date, e.category, e.location || '—', e.mode || '—', e.description || '—', Number(e.amount) || 0]),
        };
      case 'transport':
        return {
          headers: ['Date', 'Vehicle', 'Transporter', 'Delivery', 'Driver', 'Freight', 'Status'],
          rows: transports.map((t) => [t.date || '—', t.vehicle, t.transporter, t.delivery || '—', t.driver || '—', Number(t.freight) || 0, t.status]),
        };
      case 'management':
      default:
        return {
          headers: ['Metric', 'Value', 'Notes'],
          rows: [
            ['Gross Sales Value', grossSales, `${sales.length} order lines`],
            ['Less: Credit Notes', totalCredit, `${creditNotes.length} credit notes (reduce sales)`],
            ['Net Sales Value', totalSales, 'Gross sales minus credit notes'],
            ['Total Procurement Value', totalPurchases, `${purchases.length} purchase lines`],
            ['Total Operational Expenses', totalExpenses, `${expenses.length} expense entries`],
            ['Total Freight Cost', totalFreight, `${transports.length} transport trips`],
            ['Retailer Outstanding', totalOutstanding, `${customers.length} customers`],
            ['Current Stock Valuation', stockValue, `${inventory.length} stock lines`],
          ],
        };
    }
  };

  const table = getTableData();

  const handleExcelCsv = () => {
    if (!canExport) return notify('Your role does not permit exporting reports');
    downloadCsv(`alqaswaa-${tab}-report.csv`, [table.headers, ...table.rows]);
    notify('Excel-compatible CSV report downloaded');
  };

  const handlePrintPdf = () => {
    if (!canExport) return notify('Your role does not permit exporting reports');
    const win = window.open('', '_blank');
    if (!win) return notify('Allow pop-ups to print or save report as PDF');
    const label = TABS.find((t) => t.id === tab)?.label || 'Report';
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${label} Report</title>
      <style>body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{font-size:20px;margin-bottom:4px}p{color:#555;font-size:12px;margin-bottom:16px}
      table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ccc;padding:7px 9px;text-align:left}th{background:#f3f3f3}</style>
      </head><body><h1>Al-Qaswaa ERP — ${label} Report</h1>
      <p>Generated: ${new Date().toLocaleString('en-IN')} ${fromDate || toDate ? `· Range: ${fromDate || '...'} to ${toDate || '...'}` : ''} ${shop ? `· ${shop}` : ''}</p>
      <table><thead><tr>${table.headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${table.rows.map((r) => `<tr>${r.map((v) => `<td>${String(v ?? '—')}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`);
    win.document.close();
    win.print();
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">REPORTS / ANALYTICS</div>
          <h1>{title}</h1>
          <p>Live distribution reports across sales, inventory, credit, dispatch, expenses, and transport.</p>
        </div>
        {canExport && (
          <div className="heading-actions">
            <button type="button" className="secondary-btn" onClick={handlePrintPdf}>
              <Printer size={16} /> Print / PDF
            </button>
            <button type="button" className="primary-btn" onClick={handleExcelCsv}>
              <Download size={16} /> Export Excel / CSV
            </button>
          </div>
        )}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Net sales value</span>
          <strong>{money(totalSales)}</strong>
          <small>{sales.length} active lines</small>
        </div>
        <div className="kpi-card">
          <span>Procurement</span>
          <strong>{money(totalPurchases)}</strong>
          <small>{purchases.length} purchase entries</small>
        </div>
        <div className="kpi-card">
          <span>Operational expenses</span>
          <strong>{money(totalExpenses)}</strong>
          <small>Freight: {money(totalFreight)}</small>
        </div>
        <div className="kpi-card">
          <span>Retailer outstanding</span>
          <strong>{money(totalOutstanding)}</strong>
          <small>Stock value: {money(stockValue)}</small>
        </div>
      </div>

      {(tab === 'management' || tab === 'shopwise') && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginTop: 16 }}>
          {tab === 'shopwise' && (
            <div className="panel" style={{ gridColumn: '1 / -1' }}>
              <div className="panel-head"><h3>Shop-wise sales, purchases &amp; expenses</h3></div>
              {shopChart.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={shopChart}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                    <XAxis dataKey="shop" tick={axis} />
                    <YAxis width={56} tick={axis} tickFormatter={short} />
                    <Tooltip {...tip} cursor={{ fill: 'var(--color-primary-soft)' }} />
                    <Legend formatter={(value) => <span style={{ color: 'var(--color-text-secondary)', fontSize: 12 }}>{value}</span>} />
                    <Bar dataKey="Sales" fill={PALETTE[0]} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Purchases" fill={PALETTE[3]} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Expenses" fill={PALETTE[4]} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : empty}
            </div>
          )}
          <div className="panel" style={{ gridColumn: tab === 'management' ? '1 / -1' : undefined }}>
            <div className="panel-head"><h3>Monthly trend</h3></div>
            {monthData.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={monthData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                  <XAxis dataKey="month" tick={axis} />
                  <YAxis width={56} tick={axis} tickFormatter={short} />
                  <Tooltip {...tip} cursor={{ fill: 'var(--color-primary-soft)' }} />
                  <Legend formatter={(value) => <span style={{ color: 'var(--color-text-secondary)', fontSize: 12 }}>{value}</span>} />
                  <Bar dataKey="Sales" fill={PALETTE[0]} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Purchases" fill={PALETTE[3]} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Expenses" fill={PALETTE[4]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : empty}
          </div>
          <div className="panel">
            <div className="panel-head"><h3>Expenses by category</h3></div>
            {expenseData.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={expenseData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                    {expenseData.map((_, i) => (
                      <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...tip} />
                  <Legend formatter={(value) => <span style={{ color: 'var(--color-text-secondary)', fontSize: 12 }}>{value}</span>} />
                </PieChart>
              </ResponsiveContainer>
            ) : empty}
          </div>
          <div className="panel">
            <div className="panel-head"><h3>Top products by sales</h3></div>
            {productData.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={productData} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-border)" />
                  <XAxis type="number" tick={axis} tickFormatter={short} />
                  <YAxis type="category" dataKey="name" width={110} tick={axis} />
                  <Tooltip {...tip} cursor={{ fill: 'var(--color-primary-soft)' }} />
                  <Bar dataKey="value" name="Sales" fill={PALETTE[1]} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : empty}
          </div>
          <div className="panel">
            <div className="panel-head"><h3>Top retailer outstanding</h3></div>
            {dueData.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={dueData} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-border)" />
                  <XAxis type="number" tick={axis} tickFormatter={short} />
                  <YAxis type="category" dataKey="name" width={110} tick={axis} />
                  <Tooltip {...tip} cursor={{ fill: 'var(--color-primary-soft)' }} />
                  <Bar dataKey="value" name="Outstanding" fill={PALETTE[4]} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : empty}
          </div>
        </div>
      )}

      <div className="panel data-panel" style={{ marginTop: 16 }}>
        <div className="table-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="row-actions" style={{ flexWrap: 'wrap' }}>
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={tab === t.id ? 'primary-btn' : 'secondary-btn compact'}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="row-actions" style={{ alignItems: 'center' }}>
            <input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            <span>to</span>
            <input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            <select aria-label="Shop filter" value={shop} onChange={(e) => setShop(e.target.value)}>
              <option value="">All shops &amp; godowns</option>
              {locationNames.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            {(fromDate || toDate || shop) && (
              <button type="button" className="secondary-btn compact" onClick={() => { setFromDate(''); setToDate(''); setShop(''); }}>
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {table.headers.map((h) => (
                  <th key={h}>{h.toUpperCase()}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => (
                    <td key={j}>
                      {typeof cell === 'number' && /value|total|limit|outstanding|credit|amount|freight|valuation|costs/i.test(table.headers[j])
                        ? money(cell)
                        : String(cell ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
              {!table.rows.length && (
                <tr>
                  <td colSpan={table.headers.length} className="empty-table">
                    No records match the selected report filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}