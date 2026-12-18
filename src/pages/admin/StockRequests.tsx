import { useState, type FormEvent } from 'react';
import Status from '../../components/Status';
import { itemKey, moveStock, nextRequestNo, stockAt } from '../../services/stockRequests';
import './billing.css';

type Row = Record<string, any>;
type Props = {
  requests: Row[];
  inventory: Row[];
  mine: string[]; // locations this person works at
  all: string[]; // every shop and godown of the business
  owner: boolean;
  canCreate: boolean; // raise and cancel requests
  canHandle: boolean; // send or reject requests made to your location
  createdBy: string;
  notify: (m: string) => void;
  onSave: (requests: Row[]) => void;
  onSend: (inventory: Row[], requests: Row[], transfer: Row) => void;
};

const today = () => new Date().toLocaleDateString('en-CA');
const round = (n: number) => Math.round(n * 1000) / 1000;
const blank = { to: '', from: '', item: '', quantity: '', note: '' };

export default function StockRequests({ requests, inventory, mine, all, owner, canCreate, canHandle, createdBy, notify, onSave, onSend }: Props) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(blank);
  const [side, setSide] = useState<'all' | 'incoming' | 'outgoing'>('all');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [acting, setActing] = useState<{ row: Row; kind: 'send' | 'reject'; quantity: string; note: string } | null>(null);

  const myPlaces = owner ? all : mine;
  const supplyOptions = all.filter((l) => l !== form.to);
  // Items the supplying location actually holds
  const items = [...new Map(inventory.filter((r) => r.location === form.from && Number(r.quantity) > 0).map((r) => [itemKey(r), r])).entries()];
  const available = form.from && form.item ? stockAt(inventory, form.from, form.item) : 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const quantity = round(Number(form.quantity));
    const source = inventory.find((r) => r.location === form.from && itemKey(r) === form.item);
    if (!myPlaces.includes(form.to)) return notify('Choose one of your own shops or godowns to receive the stock');
    if (!all.includes(form.from) || form.from === form.to) return notify('Choose a different location to request from');
    if (!source || !(quantity > 0)) return notify('Choose an item and enter a valid quantity');
    onSave([
      ...requests,
      {
        id: Date.now(), requestNo: nextRequestNo(requests), date: today(), from: form.from, to: form.to,
        product: source.product, unit: source.unit, quantity, note: form.note.trim(), status: 'Pending', createdBy,
      },
    ]);
    setForm(blank);
    setAdding(false);
    notify('Stock request sent');
  };

  const cancel = (row: Row) => {
    onSave(requests.map((r) => (r.id === row.id ? { ...r, status: 'Cancelled', handledDate: today() } : r)));
    notify(`${row.requestNo} cancelled`);
  };

  const confirmAct = () => {
    if (!acting) return;
    const { row, kind, note } = acting;
    if (kind === 'reject') {
      onSave(requests.map((r) => (r.id === row.id ? { ...r, status: 'Rejected', handledBy: createdBy, handledDate: today(), handledNote: note.trim() } : r)));
      notify(`${row.requestNo} rejected`);
      return setActing(null);
    }
    const quantity = round(Number(acting.quantity));
    const moved = moveStock(inventory, row.from, row.to, itemKey(row), quantity);
    if ('error' in moved) return notify(moved.error);
    onSend(
      moved.inventory,
      requests.map((r) => (r.id === row.id ? { ...r, status: 'Sent', sentQty: quantity, handledBy: createdBy, handledDate: today(), handledNote: note.trim() } : r)),
      { id: Date.now(), date: today(), from: row.from, to: row.to, product: row.product, unit: row.unit, quantity, createdBy, requestNo: row.requestNo },
    );
    notify(`${quantity} ${row.unit} sent to ${row.to}`);
    setActing(null);
  };

  const incoming = (r: Row) => owner || mine.includes(r.from);
  const outgoing = (r: Row) => owner || mine.includes(r.to);
  const shown = requests
    .filter((r) => (side === 'incoming' ? incoming(r) && (owner || !mine.includes(r.to) || mine.includes(r.from)) : side === 'outgoing' ? outgoing(r) : true))
    .filter((r) => !status || r.status === status)
    .filter((r) => `${r.requestNo} ${r.product} ${r.from} ${r.to}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || Number(b.id) - Number(a.id));
  const waiting = requests.filter((r) => r.status === 'Pending' && incoming(r)).length;

  const select = (key: 'to' | 'from' | 'item', label: string, options: [string, string][]) => (
    <div className="form-field"><label>{label} *</label>
      <select required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value, ...(key === 'from' ? { item: '' } : {}) })}>
        <option value="">Choose...</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </div>
  );

  return (
    <div className="billing-page inv-scope">
      <div className="billing-heading">
        <div><span className="billing-eyebrow">INVENTORY</span><h1>{adding ? 'Request Stock' : 'Stock Requests'}</h1></div>
        {adding
          ? <button className="btn btn-light" onClick={() => setAdding(false)}>Back to list</button>
          : <button className="btn btn-primary" disabled={!canCreate || !myPlaces.length} onClick={() => setAdding(true)}>+ Request Stock</button>}
      </div>

      {adding ? (
        <form className="billing-section" onSubmit={submit}>
          <p className="summary-note">Ask a godown or another shop to send you stock. The stock moves only when they send it.</p>
          <div className="billing-form-grid">
            {select('to', 'Receive at (your location)', myPlaces.map((l) => [l, l]))}
            {select('from', 'Request from', supplyOptions.map((l) => [l, l]))}
            {select('item', 'Item', items.map(([key, r]) => [key, `${r.product} (${r.unit}) — ${stockAt(inventory, form.from, key)} available`]))}
            <div className="form-field"><label>Quantity * {form.from && form.item ? `(available there: ${available})` : ''}</label>
              <input type="number" required min="0.001" step="any" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </div>
            <div className="form-field"><label>Note</label>
              <input value={form.note} placeholder="Urgency, vehicle, remarks" onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
          </div>
          {form.from && !items.length && <p className="empty-table">{form.from} has no stock to request.</p>}
          <button type="submit" className="btn btn-primary save-order-btn">Send request</button>
        </form>
      ) : (
        <section className="billing-section">
          {acting && (
            <div className="partner-summary" style={{ marginBottom: 14, display: 'grid', gap: 10, padding: 14 }}>
              <strong>{acting.kind === 'send' ? `Send stock for ${acting.row.requestNo}` : `Reject ${acting.row.requestNo}`}</strong>
              <span>{acting.row.product}: {acting.row.quantity} {acting.row.unit} requested by {acting.row.to}</span>
              {acting.kind === 'send' && (
                <div className="form-field"><label>Quantity to send (available at {acting.row.from}: {stockAt(inventory, acting.row.from, itemKey(acting.row))})</label>
                  <input type="number" min="0.001" step="any" value={acting.quantity} onChange={(e) => setActing({ ...acting, quantity: e.target.value })} />
                </div>
              )}
              <div className="form-field"><label>{acting.kind === 'send' ? 'Note' : 'Reason'}</label>
                <input value={acting.note} onChange={(e) => setActing({ ...acting, note: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary" onClick={confirmAct}>{acting.kind === 'send' ? 'Send stock' : 'Reject request'}</button>
                <button className="btn btn-light" onClick={() => setActing(null)}>Close</button>
              </div>
            </div>
          )}
          <div className="invoice-list-toolbar">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search request, item or location" />
            <select value={side} onChange={(e) => setSide(e.target.value as typeof side)}>
              <option value="all">All requests</option>
              <option value="incoming">To send from my locations{waiting ? ` (${waiting} waiting)` : ''}</option>
              <option value="outgoing">Requested by my locations</option>
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {['Pending', 'Sent', 'Rejected', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}
            </select>
            <span>{shown.length} requests</span>
          </div>
          <div className="billing-table-wrap"><table className="billing-table">
            <thead><tr><th>Request</th><th>Date</th><th>Item</th><th>Quantity</th><th>Request from</th><th>Receive at</th><th>Requested by</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.requestNo}</strong>{r.note && <div><small>{r.note}</small></div>}</td>
                  <td>{r.date}</td>
                  <td>{r.product}</td>
                  <td>{r.quantity} {r.unit}{r.status === 'Sent' && r.sentQty !== r.quantity && <div><small>sent {r.sentQty}</small></div>}</td>
                  <td>{r.from}</td>
                  <td>{r.to}</td>
                  <td>{r.createdBy || '—'}</td>
                  <td><Status value={r.status} />{r.handledNote && <div><small>{r.handledNote}</small></div>}</td>
                  <td>
                    {r.status === 'Pending' && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {canHandle && incoming(r) && (
                          <>
                            <button type="button" className="text-btn" onClick={() => setActing({ row: r, kind: 'send', quantity: String(Math.min(r.quantity, stockAt(inventory, r.from, itemKey(r)))), note: '' })}>Send</button>
                            <button type="button" className="danger-link" onClick={() => setActing({ row: r, kind: 'reject', quantity: '', note: '' })}>Reject</button>
                          </>
                        )}
                        {canCreate && outgoing(r) && (owner || r.createdBy === createdBy) && <button type="button" className="danger-link" onClick={() => cancel(r)}>Cancel</button>}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={9} className="empty-table">No stock requests yet.</td></tr>}
            </tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
