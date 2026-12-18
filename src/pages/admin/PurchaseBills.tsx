import { unitChoices, unitFactor, round3 } from '../../services/units';
import { PAYMENT_MODES, paidPerBill } from '../../services/ledger';
import { isSupplier } from '../../services/parties';
import { Fragment, useState } from 'react';
import { applyPurchases, availableStock } from '../../services/stock';
import { money, round2 } from '../../services/printBill';
import './billing.css';

type Row = Record<string, any>;
type Records = Record<string, Row[]>;
type Props = {
  records: Records; businessId: unknown; locations: string[];
  canCreate: boolean; canDelete: boolean; canPay: boolean; createdBy: string; save: (next: Records) => void; notify: (message: string) => void;
};

const today = () => new Date().toISOString().slice(0, 10);
const emptyHead = () => ({ supplier: '', reference: '', type: 'Company Procurement', date: today(), location: '' });
const emptyLine = { product: '', unit: '', quantity: '', rate: '' };
const lineTotal = (l: Row) => round2(Number(l.quantity) * Number(l.rate) * (1 + (Number(l.gstRate) || 0) / 100));

export default function PurchaseBills({ records, businessId, locations, canCreate, canDelete, canPay, createdBy, save, notify }: Props) {
  const [adding, setAdding] = useState(false);
  const [head, setHead] = useState(emptyHead);
  const [line, setLine] = useState(emptyLine);
  const [lines, setLines] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [openBill, setOpenBill] = useState('');

  const mine = (name: string) => (records[name] || []).filter((r) => r.businessId === businessId);
  const others = (name: string) => (records[name] || []).filter((r) => r.businessId !== businessId);
  const suppliers = mine('Business Partners').filter((p) => isSupplier(p) && p.status !== 'Inactive');
  const items = (records.Products || []).filter((p) => (!p.businessId || p.businessId === businessId) && p.status !== 'Inactive');
  const purchases = mine('Procurement');

  const groups = new Map<string, Row[]>();
  purchases.filter((r) => !r.location || locations.includes(r.location)).forEach((r) => {
    const id = String(r.billId || r.id);
    groups.set(id, [...(groups.get(id) || []), r]);
  });
  const bills = [...groups.entries()]
    .map(([id, rows]) => ({ id, rows, first: rows[0], total: rows.reduce((n, r) => n + (Number(r.total) || 0), 0) }))
    .filter((b) => `${b.first.reference} ${b.first.supplier} ${b.first.location}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => String(b.first.date).localeCompare(String(a.first.date)));

  const allBills = [...new Set(purchases.filter((r) => r.status === 'Received').map((r) => String(r.billId || r.id)))].map((id) => {
    const rows = purchases.filter((r) => String(r.billId || r.id) === id);
    return { id, supplier: String(rows[0].supplier), date: String(rows[0].date), total: round2(rows.reduce((n, r) => n + (Number(r.total) || 0), 0)) };
  });
  const paid = paidPerBill(allBills, mine('Business Partners'), mine('Payments'));
  const [pay, setPay] = useState({ id: '', amount: '', mode: PAYMENT_MODES[0] });

  const savePayment = (bill: { id: string; first: Row; total: number }) => {
    const party = mine('Business Partners').find((p) => p.name === bill.first.supplier);
    const due = round2(bill.total - (paid.get(bill.id) || 0));
    const amount = Number(pay.amount);
    if (!party || !(amount > 0) || amount > due) return window.alert(`Enter an amount up to ${money(due)}.`);
    const payment = { id: `PAY-${Date.now()}`, kind: 'paid', partyId: party.id, partyName: party.name, amount, mode: pay.mode,
      date: today(), location: bill.first.location, note: bill.first.reference, billId: bill.id, businessId, createdBy };
    save({ ...records, Payments: [...(records.Payments || []), payment] });
    setPay({ ...pay, id: '', amount: '' });
    notify(`Payment of ${money(amount)} saved`);
  };

  const close = () => {
    setAdding(false); setHead(emptyHead()); setLine(emptyLine); setLines([]); setError('');
  };

  const addLine = () => {
    const item = items.find((p) => p.name === line.product);
    if (!item || !(Number(line.quantity) > 0) || !(Number(line.rate) > 0)) return setError('Select an item and enter quantity and rate.');
    // Entered in Bag or MT, saved in the item's own unit. The amount stays the same
    const factor = unitFactor(item, line.unit);
    setLines([...lines, { product: item.name, brand: item.brand, unit: item.unit, gstRate: Number(item.gstRate) || 0, quantity: round3(Number(line.quantity) * factor), rate: Number(line.rate) / factor, entered: line.unit && line.unit !== item.unit ? `${line.quantity} ${line.unit}` : '' }]);
    setLine(emptyLine); setError('');
  };

  const saveBill = () => {
    const reference = head.reference.trim();
    if (!head.supplier || !reference || !head.date || !head.location) return setError('Fill supplier, bill number, date and location.');
    if (!lines.length) return setError('Add at least one item.');
    if (purchases.some((r) => r.supplier === head.supplier && String(r.reference).toLowerCase() === reference.toLowerCase()))
      return setError('This supplier bill number is already added.');
    const billId = `PB-${Date.now()}`;
    const rows = lines.map((l, i) => ({ ...l, ...head, reference, id: `${billId}-${i + 1}`, billId, total: lineTotal(l), status: 'Received', businessId }));
    const result = applyPurchases(mine('Inventory'), purchases, [...purchases, ...rows]);
    // The bill also shows as an expense
    const expense = { id: `EXP-${billId}`, billId, date: head.date, category: 'Purchase', amount: round2(rows.reduce((n, r) => n + r.total, 0)),
      mode: 'Purchase bill', location: head.location, description: `Purchase bill ${reference} - ${head.supplier}`, status: 'Approved', businessId };
    save({ ...records, Inventory: [...others('Inventory'), ...result.stock], Procurement: [...others('Procurement'), ...result.purchases], Expenses: [...(records.Expenses || []), expense] });
    notify(`Purchase bill ${reference} added`);
    close();
  };

  const removeBill = (rows: Row[]) => {
    const used = rows.some((r) => r.stockApplied &&
      rows.filter((o) => o.product === r.product).reduce((n, o) => n + Number(o.quantity), 0) > availableStock(mine('Inventory'), r.location, r.product));
    if (used) return window.alert('This stock is already sold or moved, so the bill cannot be deleted.');
    if (!window.confirm(`Delete bill ${rows[0].reference || ''}? Its stock will be removed.`)) return;
    const rest = purchases.filter((r) => !rows.includes(r));
    const result = applyPurchases(mine('Inventory'), purchases, rest);
    const gone = new Set(rows.map((r) => String(r.billId || r.id)));
    save({ ...records, Inventory: [...others('Inventory'), ...result.stock], Procurement: [...others('Procurement'), ...result.purchases], Expenses: (records.Expenses || []).filter((e) => !gone.has(String(e.billId))) });
    notify('Purchase bill deleted');
  };

  const field = (label: string, control: JSX.Element) => <div className="form-field"><label>{label}</label>{control}</div>;

  return (
    <div className="billing-page">
      <div className="billing-heading">
        <div><span className="billing-eyebrow">PURCHASE</span><h1>{adding ? 'Add Purchase Bill' : 'Purchase Bills'}</h1></div>
        {adding
          ? <button className="btn btn-light" onClick={close}>Back to list</button>
          : <button className="btn btn-primary" disabled={!canCreate} onClick={() => setAdding(true)}>+ Add Bill</button>}
      </div>

      {adding ? (
        <section className="billing-section">
          <div className="billing-form-grid">
            {field('Procurement Type', <select value={head.type} onChange={(e) => setHead({ ...head, type: e.target.value })}>
              <option value="Company Procurement">Company Procurement</option>
              <option value="Depot Procurement (Self)">Depot Procurement (Self)</option>
            </select>)}
            {field('Supplier *', <select value={head.supplier} onChange={(e) => setHead({ ...head, supplier: e.target.value })}>
              <option value="">{suppliers.length ? 'Select supplier' : 'Add a supplier in Parties first'}</option>
              {suppliers.map((s) => <option key={s.id}>{s.name}</option>)}
            </select>)}
            {field('Supplier bill no. *', <input value={head.reference} onChange={(e) => setHead({ ...head, reference: e.target.value })} />)}
            {field('Bill date *', <input type="date" value={head.date} onChange={(e) => setHead({ ...head, date: e.target.value })} />)}
            {field('Shop / godown *', <select value={head.location} onChange={(e) => setHead({ ...head, location: e.target.value })}>
              <option value="">Select location</option>
              {locations.map((l) => <option key={l}>{l}</option>)}
            </select>)}
          </div>
          <div className="product-entry-grid">
            {field('Item', <select value={line.product} onChange={(e) => setLine({ ...line, product: e.target.value, unit: '' })}>
              <option value="">{items.length ? 'Select item' : 'Add items in Inventory first'}</option>
              {items.map((p) => <option key={p.id}>{p.name}</option>)}
            </select>)}
            {field('Unit', <select value={line.unit} onChange={(e) => setLine({ ...line, unit: e.target.value })}>
              {unitChoices(items.find((p) => p.name === line.product)).map((u, i) => <option key={u} value={i ? u : ''}>{u}</option>)}
            </select>)}
            {field('Quantity', <input type="number" min="0" step="any" value={line.quantity} onChange={(e) => setLine({ ...line, quantity: e.target.value })} />)}
            {field('Rate (per chosen unit)', <input type="number" min="0" step="any" value={line.rate} onChange={(e) => setLine({ ...line, rate: e.target.value })} />)}
            <button className="btn btn-primary add-product-btn" onClick={addLine}>+ Add Item</button>
          </div>
          <div className="billing-table-wrap"><table className="billing-table">
            <thead><tr><th>Item</th><th>Quantity</th><th>Rate</th><th>GST</th><th>Amount</th><th></th></tr></thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}><td>{l.product}</td><td>{l.quantity} {l.unit}{l.entered ? ` (${l.entered})` : ''}</td><td>{money(l.rate)}</td><td>{l.gstRate}%</td><td>{money(lineTotal(l))}</td>
                  <td><button className="danger-link" onClick={() => setLines(lines.filter((_, n) => n !== i))}>Remove</button></td></tr>
              ))}
              {!lines.length && <tr><td colSpan={6} className="empty-table">No items added.</td></tr>}
            </tbody>
          </table></div>
          {error && <div className="billing-message error"><span>{error}</span></div>}
          <div className="summary-total"><span>Bill total</span><strong>{money(lines.reduce((n, l) => n + lineTotal(l), 0))}</strong></div>
          <button className="btn btn-primary save-order-btn" onClick={saveBill}>Save Bill</button>
        </section>
      ) : (
        <section className="billing-section">
          <div className="invoice-list-toolbar">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search bill no, supplier or location" />
            <span>{bills.length} bills</span>
          </div>
          <div className="billing-table-wrap"><table className="billing-table">
            <thead><tr><th>Bill No.</th><th>Date</th><th>Supplier</th><th>Location</th><th>Items</th><th>Amount</th><th>Paid</th><th>Due</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {bills.map((b) => (
                <Fragment key={b.id}>
                  <tr><td><strong>{b.first.reference || b.id}</strong></td><td>{b.first.date}</td><td>{b.first.supplier}</td><td>{b.first.location || '—'}</td><td>{b.rows.length}</td><td>{money(b.total)}</td><td>{money(paid.get(b.id) || 0)}</td><td>{money(b.total - (paid.get(b.id) || 0))}</td><td>{b.first.status}</td>
                    <td><div className="order-actions">
                      <button onClick={() => setOpenBill(openBill === b.id ? '' : b.id)}>{openBill === b.id ? 'Hide' : 'View'}</button>
                      {canPay && b.first.status === 'Received' && b.total - (paid.get(b.id) || 0) > 0.009 &&
                        <button onClick={() => setPay({ ...pay, id: b.id, amount: String(round2(b.total - (paid.get(b.id) || 0))) })}>Pay</button>}
                      {canDelete && <button className="danger-link" onClick={() => removeBill(b.rows)}>Delete</button>}
                    </div></td></tr>
                  {pay.id === b.id && (
                    <tr><td colSpan={10}><div className="order-actions">
                      <input type="number" min="0.01" step="0.01" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
                      <select value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })}>{PAYMENT_MODES.map((m) => <option key={m}>{m}</option>)}</select>
                      <button onClick={() => savePayment(b)}>Save payment</button>
                      <button onClick={() => setPay({ ...pay, id: '' })}>Cancel</button>
                    </div></td></tr>
                  )}
                  {openBill === b.id && b.rows.map((r) => (
                    <tr key={r.id}><td colSpan={4}>{r.product}</td><td>{r.quantity} {r.unit}</td><td>{money(Number(r.total) || 0)}</td><td colSpan={4}>Rate {money(Number(r.rate) || 0)}</td></tr>
                  ))}
                </Fragment>
              ))}
              {!bills.length && <tr><td colSpan={10} className="empty-table">No purchase bills yet. Select Add Bill to start.</td></tr>}
            </tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}