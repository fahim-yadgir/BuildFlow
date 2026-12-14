import { useState, type FormEvent } from 'react';
import { applyBills, availableStock } from '../../services/stock';
import { isInterState, money, printBill, totals } from '../../services/printBill';

type Row = Record<string, any>;
type Props = {
  bills: Row[]; allBills: Row[]; stock: Row[]; locations: string[]; customers: Row[];
  business: string; businessKey: string; stamp: Row; canCreate: boolean; canDelete: boolean;
  notify: (m: string) => void; onSave: (stock: Row[], bills: Row[]) => void;
};

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
const today = () => new Date().toLocaleDateString('en-CA');
const emptyLine = () => ({ product: '', quantity: '', rate: '', gstRate: '18' });

// INV/26-27/0001: the series restarts every April
function nextNumber(bills: Row[], date: string) {
  const [y, m] = date.split('-').map(Number);
  const start = m >= 4 ? y : y - 1;
  const prefix = `INV/${String(start).slice(2)}-${String(start + 1).slice(2)}/`;
  const last = Math.max(0, ...bills.filter((b) => String(b.order).startsWith(prefix)).map((b) => Number(String(b.order).slice(prefix.length)) || 0));
  return prefix + String(last + 1).padStart(4, '0');
}

export default function Billing(p: Props) {
  const settingsKey = `alq_seller_${p.businessKey}`;
  const [seller, setSeller] = useState<{ gst: string; address: string }>(() => {
    try { return JSON.parse(localStorage.getItem(settingsKey) || '') } catch { return { gst: '', address: '' }; }
  });
  const blank = { date: today(), retailer: '', gstNumber: '', poNumber: '', poDate: '', location: p.locations[0] || '' };
  const [head, setHead] = useState(blank);
  const [lines, setLines] = useState([emptyLine()]);
  const number = nextNumber(p.allBills, head.date);
  const sum = totals(lines);
  const products = [...new Set(p.stock.filter((s) => s.location === head.location).map((s) => String(s.product)))];
  const invoices = Object.values(p.bills.reduce<Record<string, Row[]>>((all, b) => { (all[b.order] ||= []).push(b); return all; }, {})).reverse();

  const updateSeller = (next: { gst: string; address: string }) => {
    setSeller(next);
    localStorage.setItem(settingsKey, JSON.stringify(next));
  };
  const setLine = (i: number, key: string, value: string) => setLines(lines.map((l, j) => (j === i ? { ...l, [key]: value } : l)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if ([head.gstNumber, seller.gst].some((g) => g && !GSTIN.test(g))) return p.notify('Enter a valid 15 character GST number');
    for (const l of lines) {
      const wanted = lines.filter((x) => x.product === l.product).reduce((n, x) => n + Number(x.quantity), 0);
      const have = availableStock(p.stock, head.location, l.product);
      if (!products.includes(l.product) || wanted > have) return p.notify(`Enter a valid quantity. Only ${have} of ${l.product || 'this product'} in stock`);
    }
    const id = Date.now();
    const rows = lines.map((l, i) => ({
      ...p.stamp, ...head, id: id + i, order: number, product: l.product, quantity: Number(l.quantity), rate: Number(l.rate),
      gstRate: Number(l.gstRate), total: totals([l]).total, status: 'Pending',
    }));
    const result = applyBills(p.stock, [], rows);
    p.onSave(result.stock, [...p.allBills, ...result.bills]);
    setHead({ ...blank, location: head.location });
    setLines([emptyLine()]);
    p.notify(`Invoice ${number} added successfully`);
  };

  const change = (rows: Row[], status?: string) => {
    if (!status && !window.confirm(`Delete invoice ${rows[0].order}? Stock will be returned.`)) return;
    const next = status ? rows.map((r) => ({ ...r, status })) : [];
    const result = applyBills(p.stock, rows, next);
    p.onSave(result.stock, [...p.allBills.filter((b) => !rows.some((r) => r.id === b.id)), ...result.bills]);
    p.notify(status ? 'Invoice updated successfully' : 'Invoice deleted successfully');
  };

  const input = (label: string, value: string, set: (v: string) => void, extra: Row = {}) => (
    <label>{label}<input value={value} onChange={(e) => set(e.target.value)} {...extra} /></label>
  );

  return (
    <>
      <h1>Billing</h1>
      {p.canCreate && (
        <form className="sa-card inv" onSubmit={submit}>
          <div className="inv-head">
            <h3>Tax invoice {number}</h3>
            <span>{isInterState(seller.gst, head.gstNumber) ? 'IGST' : 'CGST + SGST'}</span>
          </div>
          <div className="sa-form inv-grid">
            {input('Customer name', head.retailer, (v) => {
              const known = p.customers.find((c) => c.name === v);
              setHead({ ...head, retailer: v, gstNumber: known?.gstNumber || head.gstNumber });
            }, { required: true, list: 'inv-customers' })}
            {input('Customer GST number', head.gstNumber, (v) => setHead({ ...head, gstNumber: v.toUpperCase() }), { maxLength: 15 })}
            {input('Invoice date', head.date, (v) => setHead({ ...head, date: v }), { type: 'date', required: true })}
            {input('Purchase order number', head.poNumber, (v) => setHead({ ...head, poNumber: v }))}
            {input('Purchase order date', head.poDate, (v) => setHead({ ...head, poDate: v }), { type: 'date' })}
            <label>Shop or godown
              <select required value={head.location} onChange={(e) => { setHead({ ...head, location: e.target.value }); setLines([emptyLine()]); }}>
                {p.locations.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            {input('Your GST number', seller.gst, (v) => updateSeller({ ...seller, gst: v.toUpperCase() }), { maxLength: 15 })}
            {input('Your business address', seller.address, (v) => updateSeller({ ...seller, address: v }))}
          </div>
          <datalist id="inv-customers">{p.customers.map((c) => <option key={c.id} value={c.name} />)}</datalist>
          {lines.map((l, i) => (
            <div className="sa-form inv-line" key={i}>
              <label>Product
                <select required value={l.product} onChange={(e) => setLine(i, 'product', e.target.value)}>
                  <option value="">Choose...</option>
                  {products.map((x) => <option key={x}>{x}</option>)}
                </select>
              </label>
              {input(l.product ? `Qty (stock ${availableStock(p.stock, head.location, l.product)})` : 'Qty', l.quantity, (v) => setLine(i, 'quantity', v), { type: 'number', required: true, min: 0.001, step: 'any' })}
              {input('Rate', l.rate, (v) => setLine(i, 'rate', v), { type: 'number', required: true, min: 0, step: 'any' })}
              {input('GST %', l.gstRate, (v) => setLine(i, 'gstRate', v), { type: 'number', required: true, min: 0, max: 100, step: 'any' })}
              <button type="button" className="text-btn" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button type="button" className="secondary-btn" onClick={() => setLines([...lines, emptyLine()])}>Add item</button>
          <div className="inv-sum">
            <p>Taxable value: {money(sum.taxable)}</p>
            <p>GST: {money(sum.tax)}</p>
            <h2>Total: {money(sum.total)}</h2>
            <button type="submit" className="primary-btn">Save invoice</button>
          </div>
        </form>
      )}
      <div className="sa-card stock-scroll">
        <h3>Invoices</h3>
        {invoices.length === 0 ? <p>No invoices yet.</p> : (
          <table className="perm">
            <thead><tr>{['Invoice', 'Date', 'Customer', 'Amount', 'Status', 'Actions'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {invoices.map((rows) => (
                <tr key={rows[0].order}>
                  <td>{rows[0].order}</td><td>{rows[0].date}</td><td>{rows[0].retailer}</td>
                  <td>{money(rows.reduce((n, r) => n + (Number(r.total) || 0), 0))}</td><td>{rows[0].status}</td>
                  <td>
                    <button type="button" className="text-btn" onClick={() => printBill(rows, { name: p.business, ...seller })}>Print</button>
                    {p.canCreate && rows[0].status === 'Pending' && <button type="button" className="text-btn" onClick={() => change(rows, 'Paid')}>Mark paid</button>}
                    {p.canDelete && <button type="button" className="text-btn" onClick={() => change(rows)}>Delete</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}