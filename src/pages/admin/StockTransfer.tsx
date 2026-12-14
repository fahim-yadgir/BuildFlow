import { useState, type FormEvent } from 'react';

type Row = Record<string, any>;
type Props = {
  inventory: Row[];
  history: Row[];
  mine: string[];
  all: string[];
  canCreate: boolean;
  notify: (m: string) => void;
  onTransfer: (inventory: Row[], entry: Row) => void;
};

const keyOf = (r: Row) => `${String(r.product ?? '').trim().toLowerCase()}|${String(r.unit ?? '').trim().toLowerCase()}`;
const round = (n: number) => Math.round(n * 1000) / 1000;
const statusFor = (n: number) => (n > 0 ? 'In Stock' : 'Out of Stock');

export default function StockTransfer({ inventory, history, mine, all, canCreate, notify, onTransfer }: Props) {
  const [form, setForm] = useState({ from: '', to: '', item: '', quantity: '' });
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
    onTransfer(next, { id: Date.now(), date: new Date().toLocaleDateString('en-CA'), from: form.from, to: form.to, product: source.product, unit: source.unit, quantity });
    setForm({ ...form, quantity: '' });
    notify('Stock transfer added successfully');
  };

  const select = (key: 'from' | 'to' | 'item', label: string, options: [string, string][]) => (
    <label>{label}
      <select required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}>
        <option value="">Choose...</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  const asOptions = (list: string[]): [string, string][] => list.map((l) => [l, l]);
  const shown = history.filter((h) => mine.includes(h.from) || mine.includes(h.to)).reverse();

  return (
    <>
      <h1>Stock Transfers</h1>
      {canCreate && (
        <form className="sa-card sa-form" onSubmit={submit}>
          {select('from', 'From', asOptions(mine))}
          {select('to', 'To', asOptions(all.filter((l) => l !== form.from)))}
          {select('item', 'Product', items.map(([key, r]) => [key, `${r.product} (${r.unit})`]))}
          <label>Quantity{form.from && form.item ? ` (available: ${available})` : ''}
            <input type="number" required min="0.001" step="any" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          </label>
          <button type="submit" className="primary-btn">Transfer stock</button>
        </form>
      )}
      <div className="sa-card stock-scroll">
        <h3>Stock by location</h3>
        {items.length === 0 ? <p>No stock yet. Add it in Inventory first.</p> : (
          <table className="perm">
            <thead><tr><th>Product</th>{mine.map((l) => <th key={l}>{l}</th>)}</tr></thead>
            <tbody>{items.map(([key, r]) => <tr key={key}><td>{r.product} ({r.unit})</td>{mine.map((l) => <td key={l}>{stockAt(l, key)}</td>)}</tr>)}</tbody>
          </table>
        )}
      </div>
      <div className="sa-card stock-scroll">
        <h3>Transfer history</h3>
        {shown.length === 0 ? <p>No transfers yet.</p> : shown.map((h) => <p key={h.id}>{h.date}: {h.quantity} {h.unit} {h.product}, {h.from} to {h.to}</p>)}
      </div>
    </>
  );
}