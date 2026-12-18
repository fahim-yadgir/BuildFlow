import { useState, type FormEvent } from 'react';
import { PAYMENT_MODES, withBalances } from '../../services/ledger';
import { isCustomer, isSupplier } from '../../services/parties';
import { money } from '../../services/printBill';
import './billing.css';

type Row = Record<string, any>;
type Records = Record<string, Row[]>;
type Props = {
  records: Records; businessId: unknown; locations: string[]; createdBy: string;
  canCreate: boolean; canDelete: boolean; save: (next: Records) => void; notify: (message: string) => void;
};

const blank = () => ({ kind: 'received', partyId: '', amount: '', mode: PAYMENT_MODES[0], date: new Date().toISOString().slice(0, 10), location: '', note: '' });

export default function PaymentsPage({ records, businessId, locations, createdBy, canCreate, canDelete, save, notify }: Props) {
  const [form, setForm] = useState<Row | null>(null);
  const [error, setError] = useState('');
  const parties = withBalances(records, businessId);
  const received = form?.kind === 'received';
  const choices = parties.filter(received ? isCustomer : isSupplier);
  const balanceOf = (p: Row) => (received ? p.receivable : p.payable);
  const due = parties.filter((p) => p.receivable);
  const history = (records.Payments || [])
    .filter((p) => p.kind !== 'credit' && p.businessId === businessId && (!p.location || locations.includes(p.location)))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const set = (key: string) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const party = choices.find((p) => String(p.id) === form!.partyId);
    const amount = Number(form!.amount);
    if (!party || !(amount > 0) || !form!.location || !form!.date) return setError('Fill party, amount, date and shop or godown.');
    if (amount > balanceOf(party) && !window.confirm('This is more than the balance. Save the extra as advance?')) return;
    const payment = { ...form, id: `PAY-${Date.now()}`, partyId: party.id, partyName: party.name, amount, businessId, createdBy };
    save({ ...records, Payments: [...(records.Payments || []), payment] });
    notify(`Payment of ${money(amount)} saved`);
    setForm(null);
  };

  const remove = (payment: Row) => {
    if (!window.confirm(`Delete this payment of ${money(payment.amount)}?`)) return;
    save({ ...records, Payments: (records.Payments || []).filter((p) => p.id !== payment.id) });
  };

  return (
    <div className="billing-page">
      <div className="billing-heading">
        <div><span className="billing-eyebrow">ACCOUNTS</span><h1>{form ? 'Add Payment' : 'Payments'}</h1></div>
        {form
          ? <button className="btn btn-light" onClick={() => setForm(null)}>Back to list</button>
          : <button className="btn btn-primary" disabled={!canCreate} onClick={() => { setError(''); setForm(blank()); }}>+ Add Payment</button>}
      </div>

      {form ? (
        <form className="billing-section" onSubmit={submit}>
          <div className="billing-form-grid">
            <div className="form-field"><label>Type</label><select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value, partyId: '' })}>
              <option value="received">Received from customer</option><option value="paid">Paid to supplier</option>
            </select></div>
            <div className="form-field"><label>Party *</label><select value={form.partyId} onChange={set('partyId')}>
              <option value="">Select party</option>
              {choices.map((p) => <option key={p.id} value={String(p.id)}>{p.name} ({received ? 'outstanding' : 'bills due'} {money(balanceOf(p))})</option>)}
            </select></div>
            <div className="form-field"><label>Amount *</label><input type="number" min="0.01" step="0.01" value={form.amount} onChange={set('amount')} /></div>
            <div className="form-field"><label>Mode</label><select value={form.mode} onChange={set('mode')}>{PAYMENT_MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
            <div className="form-field"><label>Date *</label><input type="date" value={form.date} onChange={set('date')} /></div>
            <div className="form-field"><label>Shop / godown *</label><select value={form.location} onChange={set('location')}>
              <option value="">Select location</option>{locations.map((l) => <option key={l}>{l}</option>)}
            </select></div>
            <div className="form-field"><label>Note / reference</label><input value={form.note} onChange={set('note')} /></div>
          </div>
          {error && <div className="billing-message error"><span>{error}</span></div>}
          <button type="submit" className="btn btn-primary save-order-btn">Save Payment</button>
        </form>
      ) : (
        <>
          <section className="billing-section">
            <h2>Customer outstanding</h2>
            <div className="billing-table-wrap"><table className="billing-table">
              <thead><tr><th>Customer</th><th>To receive</th></tr></thead>
              <tbody>
                {due.map((p) => <tr key={p.id}><td><strong>{p.name}</strong></td><td>{money(p.receivable)}</td></tr>)}
                {!due.length && <tr><td colSpan={2} className="empty-table">No pending balance.</td></tr>}
              </tbody>
            </table></div>
          </section>
          <section className="billing-section">
            <h2>Payment history</h2>
            <div className="billing-table-wrap"><table className="billing-table">
              <thead><tr><th>Date</th><th>Party</th><th>Type</th><th>Mode</th><th>Amount</th><th>Location</th><th>By</th><th></th></tr></thead>
              <tbody>
                {history.map((p) => (
                  <tr key={p.id}><td>{p.date}</td><td>{p.partyName}</td><td>{p.kind === 'received' ? 'Received' : p.kind === 'credit' ? 'Credit note' : 'Paid'}</td><td>{p.mode}</td><td>{money(p.amount)}</td><td>{p.location}</td><td>{p.createdBy}</td>
                    <td>{canDelete && <button className="danger-link" onClick={() => remove(p)}>Delete</button>}</td></tr>
                ))}
                {!history.length && <tr><td colSpan={8} className="empty-table">No payments yet.</td></tr>}
              </tbody>
            </table></div>
          </section>
        </>
      )}
    </div>
  );
}