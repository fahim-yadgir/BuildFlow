import { useState, type FormEvent } from 'react';
import { withBalances } from '../../services/ledger';
import { isCustomer } from '../../services/parties';
import { nextNoteNo, noteTotal } from '../../services/creditNotes';
import { money, loadSeller, sellerForShop, printCreditNote } from '../../services/printBill';
import './billing.css';

type Row = Record<string, any>;
type Records = Record<string, Row[]>;
type Props = {
  records: Records; businessId: unknown; locations: string[]; shops: Row[]; business: string;
  canCreate: boolean; createdBy: string; save: (next: Records) => void; notify: (m: string) => void;
};

const REASONS = ['Goods returned', 'Price correction', 'Damaged goods', 'Short delivery', 'Other'];
const today = () => new Date().toISOString().slice(0, 10);
const blank = () => ({ partyId: '', order: '', amount: '', reason: REASONS[0], note: '', date: today(), location: '' });

export default function CreditNotesPage({ records, businessId, locations, shops, business, canCreate, createdBy, save, notify }: Props) {
  const [form, setForm] = useState<Row | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const mine = (name: string) => (records[name] || []).filter((r) => r.businessId === businessId);
  const customers = withBalances(records, businessId).filter(isCustomer);
  const notes = mine('Credit Notes');
  const shown = notes
    .filter((n) => !n.location || locations.includes(n.location))
    .filter((n) => `${n.noteNo} ${n.partyName} ${n.order || ''} ${n.reason}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.noteNo).localeCompare(String(a.noteNo)));

  const invoices = (partyId: string) => {
    const rows = mine('Sales Orders').filter((r) => r.status !== 'Cancelled' && String(r.partnerId) === partyId);
    return [...new Set(rows.map((r) => String(r.order || r.orderId)))].map((id) => ({
      id, total: rows.filter((r) => String(r.order || r.orderId) === id).reduce((n, r) => n + (Number(r.total) || 0), 0),
    }));
  };
  const picked = form ? invoices(form.partyId).find((i) => i.id === form.order) : undefined;
  const set = (key: string) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const party = customers.find((c) => String(c.id) === form!.partyId);
    const amount = Math.round(Number(form!.amount) * 100) / 100;
    if (!party || !(amount > 0) || !form!.location) return setError('Select customer, amount and shop.');
    if (picked && amount > picked.total) return setError(`The amount cannot be more than the invoice total of ${money(picked.total)}.`);
    const note = {
      id: `CN-${Date.now()}`, noteNo: nextNoteNo(notes), date: form!.date, partyId: party.id, partyName: party.name, order: form!.order || '', amount,
      reason: form!.reason === 'Other' ? form!.note || 'Other' : `${form!.reason}${form!.note ? ` - ${form!.note}` : ''}`,
      source: 'Manual', location: form!.location, status: 'Issued', businessId, createdBy,
    };
    save({ ...records, 'Credit Notes': [...(records['Credit Notes'] || []), note] });
    notify(`Credit note ${note.noteNo} created`);
    setForm(null);
  };

  const print = (note: Row) => {
    const shop = shops.find((s) => `Shop: ${s.name}` === note.location);
    const seller = sellerForShop(shop, loadSeller(businessId, business));
    const party = customers.find((c) => String(c.id) === String(note.partyId)) || {};
    printCreditNote(note, seller, party);
  };

  return (
    <div className="billing-page">
      <div className="billing-heading">
        <div><span className="billing-eyebrow">SALES</span><h1>{form ? 'Create Credit Note' : 'Credit Notes'}</h1></div>
        {form
          ? <button className="btn btn-light" onClick={() => setForm(null)}>Back to list</button>
          : <button className="btn btn-primary" disabled={!canCreate} onClick={() => { setError(''); setForm(blank()); }}>+ Create Credit Note</button>}
      </div>

      {form ? (
        <form className="billing-section" onSubmit={submit}>
          <div className="billing-form-grid">
            <div className="form-field"><label>Customer *</label><select value={form.partyId} onChange={(e) => setForm({ ...form, partyId: e.target.value, order: '' })}>
              <option value="">Select customer</option>{customers.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
            </select></div>
            <div className="form-field"><label>Against invoice (optional)</label><select value={form.order} onChange={set('order')}>
              <option value="">Not linked</option>{invoices(form.partyId).map((i) => <option key={i.id} value={i.id}>{i.id} ({money(i.total)})</option>)}
            </select></div>
            <div className="form-field"><label>Credit amount *</label><input type="number" min="0.01" step="0.01" value={form.amount} onChange={set('amount')} /></div>
            <div className="form-field"><label>Reason</label><select value={form.reason} onChange={set('reason')}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></div>
            <div className="form-field"><label>Note</label><input value={form.note} onChange={set('note')} /></div>
            <div className="form-field"><label>Date</label><input type="date" value={form.date} onChange={set('date')} /></div>
            <div className="form-field"><label>Shop *</label><select value={form.location} onChange={set('location')}>
              <option value="">Select shop</option>{locations.filter((l) => l.startsWith('Shop: ')).map((l) => <option key={l}>{l}</option>)}
            </select></div>
          </div>
          <p className="summary-note">A credit note reduces what the customer owes. It does not return goods to stock. For short delivery, use Dispatch Tracking.</p>
          {error && <div className="billing-message error"><span>{error}</span></div>}
          <button type="submit" className="btn btn-primary save-order-btn">Save Credit Note</button>
        </form>
      ) : (
        <section className="billing-section">
          <div className="invoice-list-toolbar">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search note no, customer or invoice" />
            <span>{shown.length} notes · {money(noteTotal(shown))}</span>
          </div>
          <div className="billing-table-wrap"><table className="billing-table">
            <thead><tr><th>Note No.</th><th>Date</th><th>Customer</th><th>Invoice</th><th>Reason</th><th>Amount</th><th>Shop</th><th></th></tr></thead>
            <tbody>
              {shown.map((n) => (
                <tr key={n.id}><td><strong>{n.noteNo}</strong></td><td>{n.date}</td><td>{n.partyName}</td><td>{n.order || '—'}</td><td>{n.reason}</td><td>{money(n.amount)}</td><td>{n.location || '—'}</td>
                  <td><button onClick={() => print(n)}>Print</button></td></tr>
              ))}
              {!shown.length && <tr><td colSpan={8} className="empty-table">No credit notes yet.</td></tr>}
            </tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
