import { useState } from 'react';
import { today, type UserRecord } from '../../auth/auth';
import {
  MODES, PLANS, clientsOf, downloadCsv, financialYear, keyOf, monthKey, monthName, paymentsOf,
  rupees, staffOf, statusOf, total, type Payment,
} from './subscription';

type Props = { users: UserRecord[]; me: UserRecord; save: (u: UserRecord[]) => void; say: (m: string) => void };

const RANGES = ['This month', 'Last month', 'This financial year', 'Last financial year', 'All time', 'Custom'];

export default function Reports({ users, me, save, say }: Props) {
  const [range, setRange] = useState('This financial year');
  const [custom, setCustom] = useState({ from: today(), to: today() });
  const clients = clientsOf(users);
  const all = paymentsOf(me);

  const inRange = (p: Payment) => {
    if (range === 'This month') return p.date.startsWith(monthKey(0));
    if (range === 'Last month') return p.date.startsWith(monthKey(-1));
    if (range === 'All time') return true;
    const [from, to] = range === 'Custom' ? [custom.from, custom.to] : financialYear(range === 'Last financial year' ? -1 : 0);
    return p.date >= from && p.date <= to;
  };
  const list = all.filter(inRange);
  const newOnes = list.filter((p) => p.kind === 'New');
  const renewals = list.filter((p) => p.kind === 'Renewal');
  const months = [...new Set(list.map((p) => p.date.slice(0, 7)))].sort().reverse();
  const paidBy = (id: string | number) => total(all.filter((p) => p.clientId === id));

  const remove = (p: Payment) => {
    if (!window.confirm(`Remove the ${rupees(p.amount)} payment from ${p.business}? The client's end date will not change.`)) return;
    save(users.map((u) => (u.id === me.id ? { ...u, payments: all.filter((x) => x.id !== p.id) } : u)));
    say('Payment deleted successfully');
  };

  const breakdown = (title: string, names: string[], key: 'plan' | 'mode') => (
    <div className="sa-card sa-scroll">
      <h3>{title}</h3>
      <table>
        <thead><tr><th>{key === 'plan' ? 'Plan' : 'Mode'}</th><th>Payments</th><th>Income</th></tr></thead>
        <tbody>
          {names.map((n) => {
            const rows = list.filter((p) => p[key] === n);
            return <tr key={n}><td>{n}</td><td>{rows.length}</td><td>{rupees(total(rows))}</td></tr>;
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <div className="sa-head">
        <h1>Reports</h1>
        <div className="sa-filters">
          <select aria-label="Period" value={range} onChange={(e) => setRange(e.target.value)}>{RANGES.map((r) => <option key={r}>{r}</option>)}</select>
          {range === 'Custom' && (
            <>
              <input type="date" aria-label="From date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
              <input type="date" aria-label="To date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
            </>
          )}
        </div>
      </div>

      <div className="sa-kpis">
        {([
          ['Total income', rupees(total(list)), `${list.length} payments`],
          ['From new clients', rupees(total(newOnes)), `${newOnes.length} payments`],
          ['From renewals', rupees(total(renewals)), `${renewals.length} payments`],
          ['Average payment', rupees(list.length ? total(list) / list.length : 0), 'For this period'],
        ]).map(([label, value, note]) => <div className="sa-card sa-kpi" key={label}><span>{label}</span><b>{value}</b><small>{note}</small></div>)}
      </div>

      <div className="sa-columns even">
        {breakdown('Income by plan', PLANS, 'plan')}
        {breakdown('Income by payment mode', MODES, 'mode')}
      </div>

      <div className="sa-card sa-scroll">
        <h3>Month wise income</h3>
        {months.length === 0 ? <p>No income in this period.</p> : (
          <table>
            <thead><tr><th>Month</th><th>New</th><th>Renewals</th><th>Total</th></tr></thead>
            <tbody>
              {months.map((m) => (
                <tr key={m}>
                  <td>{monthName(m)}</td>
                  <td>{rupees(total(newOnes.filter((p) => p.date.startsWith(m))))}</td>
                  <td>{rupees(total(renewals.filter((p) => p.date.startsWith(m))))}</td>
                  <td><b>{rupees(total(list.filter((p) => p.date.startsWith(m))))}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="sa-card sa-scroll">
        <div className="sa-head">
          <h3>Payment history</h3>
          <button type="button" className="secondary-btn" onClick={() => downloadCsv('payments.csv', [['Date', 'Business', 'Type', 'Plan', 'Cycle', 'Amount', 'Mode', 'From', 'To'], ...list.map((p) => [p.date, p.business, p.kind, p.plan, p.cycle, p.amount, p.mode, p.from, p.to])])}>Download CSV</button>
        </div>
        {list.length === 0 ? <p>No payments in this period.</p> : (
          <table>
            <thead><tr>{['Date', 'Business', 'Type', 'Plan', 'Period', 'Mode', 'Amount', ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
            <tbody>
              {[...list].reverse().map((p) => (
                <tr key={p.id}>
                  <td>{p.date}</td><td>{p.business}</td><td>{p.kind}</td><td>{p.plan} · {p.cycle}</td><td>{p.from} to {p.to}</td><td>{p.mode}</td><td>{rupees(p.amount)}</td>
                  <td><button type="button" className="text-btn" onClick={() => remove(p)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="sa-card sa-scroll">
        <div className="sa-head">
          <h3>Client summary</h3>
          <button type="button" className="secondary-btn" onClick={() => downloadCsv('clients.csv', [['Business', 'Owner', 'Login', 'City', 'Plan', 'Staff', 'Status', 'Added on', 'Valid till', 'Total paid'], ...clients.map((c) => [c.businessName, c.name, keyOf(c), c.city, c.plan, staffOf(users, c).length, statusOf(c), c.createdAt, c.endDate, paidBy(c.id)])])}>Download CSV</button>
        </div>
        {clients.length === 0 ? <p>No clients yet.</p> : (
          <table>
            <thead><tr>{['Business', 'City', 'Plan', 'Staff', 'Status', 'Added on', 'Valid till', 'Total paid'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id}><td>{c.businessName || c.name}</td><td>{c.city || '-'}</td><td>{c.plan || 'Basic'}</td><td>{staffOf(users, c).length}</td><td>{statusOf(c)}</td><td>{c.createdAt || '-'}</td><td>{c.endDate || 'No expiry'}</td><td>{rupees(paidBy(c.id))}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}