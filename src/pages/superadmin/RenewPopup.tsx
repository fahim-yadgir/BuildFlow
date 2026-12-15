import { useState, type FormEvent } from 'react';
import { today, type UserRecord } from '../../auth/auth';
import { CYCLES, MODES, PLANS, paymentsOf, periodEnd, lastAmount, renewFrom, type Payment } from './subscription';

type Props = { client: UserRecord; users: UserRecord[]; me: UserRecord; save: (u: UserRecord[]) => void; say: (m: string) => void; close: () => void };

export default function RenewPopup({ client, users, me, save, say, close }: Props) {
  const [plan, setPlan] = useState<string>(client.plan || 'Basic');
  const [cycle, setCycle] = useState<string>(client.cycle || 'Monthly');
  const [mode, setMode] = useState(MODES[0]);
  const [typed, setTyped] = useState<string | null>(null);
  const [siteLimit, setSiteLimit] = useState<string>(String(client.siteLimit || ''));
  const from = renewFrom(client);
  const to = periodEnd(from, cycle);
  const amount = typed ?? String(lastAmount(me, client.id, plan, cycle) ?? '');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const payment: Payment = {
      id: Date.now(), clientId: client.id, business: client.businessName || client.name,
      plan, cycle, kind: 'Renewal', amount: Number(amount), mode, date: today(), from, to,
    };
    save(users.map((u) => {
      if (u.id === client.id) return { ...u, plan, cycle, siteLimit: plan === 'Premium' ? Number(siteLimit) : undefined, endDate: to, startDate: u.startDate || from };
      if (u.id === me.id) return { ...u, payments: [...paymentsOf(u), payment] };
      return u;
    }));
    say('Subscription renewed successfully');
    close();
  };

  return (
    <div className="modal-backdrop fx" onClick={close}>
      <form className="fx-drawer sa-small" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <div className="fx-head">
          <div><h2>Renew subscription</h2><p>{client.businessName || client.name}</p></div>
          <button type="button" onClick={close}>Close</button>
        </div>
        <div className="fx-grid">
          <label>Plan<select value={plan} onChange={(e) => { setPlan(e.target.value); setTyped(null); }}>{PLANS.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label>Billing cycle<select value={cycle} onChange={(e) => { setCycle(e.target.value); setTyped(null); }}>{Object.keys(CYCLES).map((c) => <option key={c}>{c}</option>)}</select></label>
          {plan === 'Premium' && <label>Shops + godowns allowed<input type="number" min="1" step="1" required value={siteLimit} onChange={(e) => setSiteLimit(e.target.value)} /></label>}
          <label>Amount received (₹)<input type="number" min="0" required value={amount} onChange={(e) => setTyped(e.target.value)} /></label>
          <label>Payment mode<select value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></label>
          <p className="wide">New period: <b>{from}</b> to <b>{to}</b></p>
        </div>
        <div className="fx-foot"><button type="submit" className="primary-btn">Save payment</button></div>
      </form>
    </div>
  );
}