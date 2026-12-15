import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { UserRecord } from '../../auth/auth';
import RenewPopup from './RenewPopup';
import {
  PLANS, clientsOf, daysLeft, financialYear, monthKey, monthName, monthlyRecurring, staffOf,
  paymentsOf, rupees, statusOf, total,
} from './subscription';

type Props = { users: UserRecord[]; me: UserRecord; save: (u: UserRecord[]) => void; say: (m: string) => void };

export default function Dashboard({ users, me, save, say }: Props) {
  const [renew, setRenew] = useState<UserRecord | null>(null);
  const clients = clientsOf(users);
  const payments = paymentsOf(me);
  const inMonth = (key: string) => total(payments.filter((p) => p.date.startsWith(key)));
  const thisMonth = inMonth(monthKey(0));
  const lastMonth = inMonth(monthKey(-1));
  const change = lastMonth ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : null;
  const [fyFrom, fyTo] = financialYear();
  const active = clients.filter((c) => statusOf(c) === 'Active');
  const expiring = active.filter((c) => c.endDate && daysLeft(c.endDate) <= 30);
  const due = [...clients.filter((c) => statusOf(c) === 'Expired'), ...expiring].sort((a, b) => String(a.endDate).localeCompare(String(b.endDate)));
  const chart = Array.from({ length: 12 }, (_, i) => {
    const key = monthKey(i - 11);
    return { month: monthName(key), income: inMonth(key) };
  });

  const cards: [string, string | number, string][] = [
    ['Income this month', rupees(thisMonth), change === null ? 'No income last month' : `${change >= 0 ? '+' : ''}${change}% vs last month`],
    ['Income this financial year', rupees(total(payments.filter((p) => p.date >= fyFrom && p.date <= fyTo))), `${rupees(total(payments))} all time`],
    ['Monthly recurring income', rupees(monthlyRecurring(users, payments)), 'From running subscriptions'],
    ['Active clients', active.length, `${clients.length} total`],
    ['Expiring in 30 days', expiring.length, `${rupees(expiring.reduce((n, c) => n + (payments.filter((p) => p.clientId === c.id).pop()?.amount ?? 0), 0))} paid last time`],
    ['Expired or blocked', clients.length - active.length, `${clients.reduce((n, c) => n + staffOf(users, c).length, 0)} staff across clients`],
  ];

  return (
    <>
      <div className="sa-head"><h1>Dashboard</h1><NavLink className="primary-btn" to="/clients">Manage clients</NavLink></div>
      <div className="sa-kpis">
        {cards.map(([label, value, note]) => <div className="sa-card sa-kpi" key={label}><span>{label}</span><b>{value}</b><small>{note}</small></div>)}
      </div>

      <div className="sa-columns">
        <div className="sa-card">
          <h3>Income, last 12 months</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="month" tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }} />
              <YAxis width={70} tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }} tickFormatter={(v) => rupees(v)} />
              <Tooltip formatter={(v) => [rupees(Number(v)), 'Income']} cursor={{ fill: 'var(--color-primary-soft)' }} />
              <Bar dataKey="income" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="sa-card">
          <h3>Active clients by plan</h3>
          {PLANS.map((p) => {
            const n = active.filter((c) => (c.plan || 'Basic') === p).length;
            return <div className="sa-bar" key={p}><span>{p}</span><div><i style={{ width: `${active.length ? (100 * n) / active.length : 0}%` }} /></div><b>{n}</b></div>;
          })}
        </div>
      </div>

      <div className="sa-columns">
        <div className="sa-card sa-scroll">
          <h3>Renewals due</h3>
          {due.length === 0 ? <p>No subscriptions need renewal.</p> : (
            <table><tbody>
              {due.map((c) => (
                <tr key={c.id}>
                  <td>{c.businessName || c.name}</td><td>{c.endDate}</td>
                  <td><span className={`sa-tag ${daysLeft(c.endDate) < 0 ? 'bad' : 'warn'}`}>{daysLeft(c.endDate) < 0 ? 'Expired' : `${daysLeft(c.endDate)} days left`}</span></td>
                  <td><button type="button" className="text-btn" onClick={() => setRenew(c)}>Renew</button></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>
        <div className="sa-card sa-scroll">
          <h3>Recent payments</h3>
          {payments.length === 0 ? <p>No payments recorded yet.</p> : (
            <table><tbody>
              {payments.slice(-6).reverse().map((p) => <tr key={p.id}><td>{p.business}</td><td>{p.date}</td><td>{p.mode}</td><td><b>{rupees(p.amount)}</b></td></tr>)}
            </tbody></table>
          )}
        </div>
      </div>
      {renew && <RenewPopup client={renew} users={users} me={me} save={save} say={say} close={() => setRenew(null)} />}
    </>
  );
}