import { useState, type FormEvent } from 'react';
import './billing.css';

type Row = Record<string, any>;
type Props = {
  inventory: Row[];
  history: Row[];
  mine: string[];
  all: string[];
  canCreate: boolean;
  createdBy: string;
  notify: (m: string) => void;
  onTransfer: (inventory: Row[], entry: Row) => void;
};

const keyOf = (r: Row) => `${String(r.product ?? '').trim().toLowerCase()}|${String(r.unit ?? '').trim().toLowerCase()}`;
const round = (n: number) => Math.round(n * 1000) / 1000;
const statusFor = (n: number) => (n > 0 ? 'In Stock' : 'Out of Stock');

export default function StockTransfer({ inventory, history, mine, all, canCreate, createdBy, notify, onTransfer }: Props) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ from: '', to: '', item: '', quantity: '' });
  const [search, setSearch] = useState('');
  const [place, setPlace] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const items = [...new Map(inventory.filter((r) => mine.includes(r.location)).map((r) => [keyOf(r), r])).entries()];
  const stockAt = (location: string, item: string) =>
    round(inventory.filter((r) => r.location === location && keyOf(r) === item).reduce((n, r) => n + (Number(r.quantity) || 0), 0));
  const available = form.from && form.item ? stockAt(form.from, form.item) : 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const quantity = round(Number(form.quantity));
    const source = inventory.find((r) => r.location === form.from && keyOf(r) === form.item);
    if (!mine.includes(form.from) || !all.includes(form.to) || form.from === form.to) return notify('Choose two different valid locations');
    if (!source || !(quantity > 0) || quantity > stockAt(form.from, form.item)) return notify('Enter a valid quantity within available stock');

    let left = quantity;
    const next = inventory.map((r) => {
      if (r.location !== form.from || keyOf(r) !== form.item) return r;
      const taken = Math.min(left, Number(r.quantity) || 0);
      left = round(left - taken);
      const rest = round((Number(r.quantity) || 0) - taken);
      return { ...r, quantity: rest, status: statusFor(rest) };
    });
    const at = next.findIndex((r) => r.location === form.to && keyOf(r) === form.item);
    if (at >= 0) {
      const total = round((Number(next[at].quantity) || 0) + quantity);
      next[at] = { ...next[at], quantity: total, status: statusFor(total) };
    } else {
      next.push({ ...source, id: Date.now(), location: form.to, quantity, status: statusFor(quantity) });
    }
    onTransfer(next, { id: Date.now(), date: new Date().toLocaleDateString('en-CA'), from: form.from, to: form.to, product: source.product, unit: source.unit, quantity, createdBy });
    setForm({ from: '', to: '', item: '', quantity: '' });
    setAdding(false);
    notify('Stock transfer added successfully');
  };

  const select = (key: 'from' | 'to' | 'item', label: string, options: [string, string][]) => (
    <div className="form-field"><label>{label} *</label>
      <select required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}>
        <option value="">Choose...</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </div>
  );
  const asOptions = (list: string[]): [string, string][] => list.map((l) => [l, l]);

  const shown = history
    .filter((h) => mine.includes(h.from) || mine.includes(h.to))
    .filter((h) => (!place || h.from === place || h.to === place)
      && (!fromDate || String(h.date) >= fromDate) && (!toDate || String(h.date) <= toDate)
      && `${h.product} ${h.from} ${h.to}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || Number(b.id) - Number(a.id));

  return (
    <div className="billing-page inv-scope">
      <div className="billing-heading">
        <div><span className="billing-eyebrow">INVENTORY</span><h1>{adding ? 'Transfer Stock' : 'Stock Transfers'}</h1></div>
        {adding
          ? <button className="btn btn-light" onClick={() => setAdding(false)}>Back to list</button>
          : <button className="btn btn-primary" disabled={!canCreate} onClick={() => setAdding(true)}>+ Transfer Stock</button>}
      </div>

      {adding ? (
        <form className="billing-section" onSubmit={submit}>
          <div className="billing-form-grid">
            {select('from', 'From', asOptions(mine))}
            {select('to', 'To', asOptions(all.filter((l) => l !== form.from)))}
            {select('item', 'Product', items.map(([key, r]) => [key, `${r.product} (${r.unit})`]))}
            <div className="form-field"><label>Quantity * {form.from && form.item ? `(available: ${available})` : ''}</label>
              <input type="number" required min="0.001" step="any" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </div>
          </div>
          {!items.length && <p className="empty-table">No stock yet. Add stock on the Inventory page first.</p>}
          <button type="submit" className="btn btn-primary save-order-btn">Transfer Stock</button>
        </form>
      ) : (
        <section className="billing-section">
          <div className="invoice-list-toolbar">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search item or location" />
            <select value={place} onChange={(e) => setPlace(e.target.value)}>
              <option value="">All locations</option>
              {mine.map((l) => <option key={l}>{l}</option>)}
            </select>
            <input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            <input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            <span>{shown.length} transfers</span>
          </div>
          <div className="billing-table-wrap"><table className="billing-table">
            <thead><tr><th>Date</th><th>Product</th><th>Quantity</th><th>From</th><th>To</th><th>By</th></tr></thead>
            <tbody>
              {shown.map((h) => (
                <tr key={h.id}><td>{h.date}</td><td><strong>{h.product}</strong></td><td>{h.quantity} {h.unit}</td><td>{h.from}</td><td>{h.to}</td><td>{h.createdBy || '—'}</td></tr>
              ))}
              {!shown.length && <tr><td colSpan={6} className="empty-table">No transfers yet. Select Transfer Stock to start.</td></tr>}
            </tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}