import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { applyBills, availableStock } from '../../services/stock';
import { isInterState, money, printBill, totals } from '../../services/printBill';
import { GSTIN_RE, formatAddress } from '../../services/partners';
import CustomerPicker, { CustomerDetails } from '../../components/CustomerPicker';

type Row = Record<string, any>;
type Props = {
  bills: Row[]; allBills: Row[]; stock: Row[]; locations: string[]; customers: Row[];
  business: string; businessKey: string; stamp: Row; canCreate: boolean; canDelete: boolean; canRegister: boolean;
  notify: (m: string) => void; onSave: (stock: Row[], bills: Row[]) => void;
};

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
  const loc = useLocation();
  const navigate = useNavigate();
  const draftKey = `alq_invoice_draft_${p.businessKey}`;
  const returned = !!(loc.state as Row | null)?.returned;
  // Coming back from "Register customer": restore the invoice that was being filled in
  const [draft] = useState<Row | null>(() => {
    try { return returned ? JSON.parse(sessionStorage.getItem(draftKey) || 'null') : null; } catch { return null; }
  });
  const blank = { date: today(), poNumber: '', poDate: '', location: p.locations[0] || '' };
  const [head, setHead] = useState<Row>(draft?.head ?? blank);
  const [lines, setLines] = useState<Row[]>(draft?.lines ?? [emptyLine()]);
  const [customer, setCustomer] = useState<Row | null>(null);

  useEffect(() => { sessionStorage.removeItem(draftKey); }, [draftKey]);
  useEffect(() => {
    const s = (loc.state ?? {}) as Row;
    if (s.selectCustomerId != null) {
      const found = p.customers.find((c) => c.id === s.selectCustomerId);
      if (!found) return;
      setCustomer(found);
    }
    if (s.selectCustomerId != null || s.returned) navigate(loc.pathname, { replace: true, state: null });
  }, [loc.state, p.customers]);

  const registerCustomer = (typedName: string) => {
    sessionStorage.setItem(draftKey, JSON.stringify({ head, lines }));
    navigate('/partners', { state: { addCustomer: true, returnTo: loc.pathname, prefillName: typedName } });
  };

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
    if (!customer) return p.notify('A valid customer is required. Choose one or register a new customer');
    if (seller.gst && !GSTIN_RE.test(seller.gst)) return p.notify('Enter a valid 15 character GST number');
    if (customer.gstNumber && !GSTIN_RE.test(customer.gstNumber)) return p.notify('This customer has an invalid GST number. Correct it in Customers');
    for (const l of lines) {
      const wanted = lines.filter((x) => x.product === l.product).reduce((n, x) => n + Number(x.quantity), 0);
      const have = availableStock(p.stock, head.location, l.product);
      if (!products.includes(l.product) || wanted > have) return p.notify(`Enter a valid quantity. Only ${have} of ${l.product || 'this product'} in stock`);
    }
    const id = Date.now();
    const rows = lines.map((l, i) => ({
      ...p.stamp, ...head, id: id + i, order: number,
      retailer: customer.name, customerId: customer.id, gstNumber: customer.gstNumber || '',
      customerAddress: formatAddress(customer), customerPhone: customer.phone || '', customerState: customer.state || '',
      product: l.product, quantity: Number(l.quantity), rate: Number(l.rate),
      gstRate: Number(l.gstRate), total: totals([l]).total, status: 'Pending',
    }));
    const result = applyBills(p.stock, [], rows);
    p.onSave(result.stock, [...p.allBills, ...result.bills]);
    setHead({ ...blank, location: head.location });
    setLines([emptyLine()]);
    setCustomer(null);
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
            <span>{isInterState(seller.gst, customer?.gstNumber) ? 'IGST' : 'CGST + SGST'}</span>
          </div>
          <div className="inv-customer">
            <div className="inv-label">Customer name <i className="req">*</i></div>
            <CustomerPicker customers={p.customers} selected={customer} onSelect={setCustomer} onRegister={registerCustomer} canRegister={p.canRegister} />
            {customer && <CustomerDetails customer={customer} />}
          </div>
          <div className="sa-form inv-grid">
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