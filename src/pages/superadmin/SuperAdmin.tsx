import { useState, type FormEvent } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { LayoutDashboard, Users, BarChart3, Settings as Cog, LogOut, Menu } from 'lucide-react';
import { hashPassword, phoneKey, today, type UserRecord } from '../../auth/auth';
import Dashboard from './Dashboard';
import Reports from './Reports';
import RenewPopup from './RenewPopup';
import { CYCLES, MODES, PLANS, clientsOf, keyOf, limitText, paymentsOf, periodEnd, staffOf, statusOf, type Payment } from './subscription';
import './superadmin.css';

type Props = { users: UserRecord[]; me: UserRecord; save: (u: UserRecord[]) => void; logout: () => void };
type PageProps = Props & { say: (m: string) => void };

const LABELS: Record<string, string> = { businessName: 'Business name', name: 'Owner name', email: 'Email', phone: 'Mobile number', city: 'City', password: 'Password' };

function Clients({ users, me, save, say }: PageProps) {
  const [renew, setRenew] = useState<UserRecord | null>(null);
  const [form, setForm] = useState<UserRecord | null>(null);
  const [query, setQuery] = useState('');
  const [showPw, setShowPw] = useState(false);
  const list = clientsOf(users).filter((x) => `${x.businessName} ${x.name} ${x.email} ${x.phone} ${x.city}`.toLowerCase().includes(query.toLowerCase()));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const f = form!;
    const old = users.find((u) => u.id === f.id);
    const email = String(f.email || '').trim().toLowerCase();
    const phone = phoneKey(f.phone);
    const others = users.filter((u) => u.id !== f.id);
    if (!email && !phone) return say('Email or mobile number is required');
    if (f.phone && phone.length !== 10) return say('Enter a valid 10 digit mobile number');
    if ((email && others.some((u) => u.email === email)) || (phone && others.some((u) => phoneKey(u.phone) === phone))) return say('This email or mobile is already registered');
    if (f.startDate && f.endDate && f.endDate < f.startDate) return say('A valid end date must be after the start date');
    if (f.password && f.password.length < 8) return say('A valid password needs 8 characters');
    const { password, amount: typed, mode, ...rest } = f;
    const row: UserRecord = {
      ...rest, email, phone, role: 'Administrator', status: f.status || 'Active', plan: f.plan || 'Basic',
      id: old?.id ?? Date.now(),
      createdAt: old?.createdAt ?? new Date().toISOString().slice(0, 10),
      passwordHash: password ? await hashPassword(password) : old?.passwordHash,
    };
    row.siteLimit = row.plan === 'Premium' ? Number(f.siteLimit) : undefined;
    let payment: Payment | null = null;
    if (!old) {
      // A new client starts a subscription: work out the end date and record what was paid
      row.cycle = f.cycle || 'Monthly';
      row.startDate = f.startDate || today();
      row.endDate = periodEnd(row.startDate, row.cycle);
      const amount = Number(typed);
      if (amount > 0) {
        payment = { id: Number(row.id) + 1, clientId: row.id, business: row.businessName, plan: row.plan, cycle: row.cycle, kind: 'New', amount, mode: mode || MODES[0], date: today(), from: row.startDate, to: row.endDate };
      }
    }
    // keep staff linked if the client's email or mobile changes
    const next = old ? users.map((u) => (u.id === old.id ? row : u.ownerEmail === keyOf(old) ? { ...u, ownerEmail: keyOf(row) } : u)) : [...users, row];
    save(payment ? next.map((u) => (u.id === me.id ? { ...u, payments: [...paymentsOf(u), payment] } : u)) : next);
    setForm(null);
    say(old ? `Client updated successfully${password ? '. Password changed' : ''}` : `Client added successfully. They sign in at /admin with ${email || phone}`);
  };

  const remove = (c: UserRecord) => {
    if (!window.confirm(`Delete ${c.businessName || c.name} and all their staff accounts?`)) return;
    save(users.filter((u) => u.id !== c.id && u.ownerEmail !== keyOf(c)));
    say('Client deleted successfully');
  };

  return (
    <>
      <div className="sa-head">
        <h1>Clients</h1>
        <button className="primary-btn" onClick={() => setForm({ startDate: today() } as unknown as UserRecord)}>Add client</button>
      </div>
      <input className="sa-search" placeholder="Search by business, name, mobile or city" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="sa-card sa-scroll">
        <table>
          <thead><tr>{['Business', 'Owner', 'Login', 'City', 'Subscription', 'Valid till', 'Staff', 'Status', 'Actions'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td>{c.businessName || '-'}</td><td>{c.name}</td><td>{keyOf(c)}</td><td>{c.city || '-'}</td><td>{c.plan || 'Basic'} · {c.cycle || 'Monthly'}<br /><small>{limitText(c)}</small></td>
                <td>{c.endDate || 'No expiry'}</td><td>{staffOf(users, c).length}</td><td>{statusOf(c)}</td>
                <td>
                  <button className="text-btn" onClick={() => setRenew(c)}>Renew</button>
                  <button className="text-btn" onClick={() => setForm({ ...c, password: '' })}>Edit</button>
                  <button className="text-btn" onClick={() => { save(users.map((u) => (u.id === c.id ? { ...u, status: c.status === 'Inactive' ? 'Active' : 'Inactive' } : u))); say('Client status updated'); }}>{c.status === 'Inactive' ? 'Unblock' : 'Block'}</button>
                  <button className="text-btn" onClick={() => remove(c)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p>No clients found.</p>}
      </div>
      {form && (
        <div className="modal-backdrop fx" onClick={() => setForm(null)}>
          <form className="fx-drawer" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
            <div className="fx-head"><h2>{form.id ? 'Edit' : 'Add'} client</h2><button type="button" onClick={() => setForm(null)}>Close</button></div>
            <div className="fx-grid">
              {Object.entries(LABELS).map(([k, label]) => (
                <label key={k}>{label}
                  <input type={k === 'password' ? (showPw ? 'text' : 'password') : k === 'email' ? 'email' : 'text'} value={form[k] || ''}
                    autoComplete={k === 'password' ? 'new-password' : 'off'}
                    placeholder={k === 'password' && form.id ? 'Leave blank to keep the current password' : ''}
                    required={k === 'businessName' || k === 'name' || (k === 'password' && !form.id)}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                </label>
              ))}
              <div className="wide"><button type="button" className="text-btn" onClick={() => setShowPw(!showPw)}>{showPw ? 'Hide' : 'Show'} password</button></div>
              <label>Start date<input type="date" required={!form.id} value={form.startDate || ''} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label>
              <label>Plan<select value={form.plan || 'Basic'} onChange={(e) => setForm({ ...form, plan: e.target.value })}>{PLANS.map((p) => <option key={p}>{p}</option>)}</select></label>
              {form.plan === 'Premium' && <label>Shops + godowns allowed<input type="number" min="1" step="1" required value={form.siteLimit || ''} onChange={(e) => setForm({ ...form, siteLimit: e.target.value })} /></label>}
              <p className="wide">{form.plan === 'Premium' ? 'You decide the shop and godown limit' : `Includes ${limitText(form)}`}. Staff accounts are unlimited.</p>
              {form.id ? (
                <label>End date<input type="date" value={form.endDate || ''} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                  {form.endDate && form.endDate < today() && <small style={{ color: 'var(--color-danger)' }}>This date has passed, so the client cannot sign in.</small>}
                </label>
              ) : (
                <>
                  <label>Billing cycle<select value={form.cycle || 'Monthly'} onChange={(e) => setForm({ ...form, cycle: e.target.value })}>{Object.keys(CYCLES).map((c) => <option key={c}>{c}</option>)}</select></label>
                  <label>Amount received (₹)<input type="number" min="0" required value={form.amount ?? ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
                  <label>Payment mode<select value={form.mode || MODES[0]} onChange={(e) => setForm({ ...form, mode: e.target.value })}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></label>
                  <p className="wide">Valid till <b>{periodEnd(form.startDate || today(), form.cycle || 'Monthly')}</b>
                    {periodEnd(form.startDate || today(), form.cycle || 'Monthly') < today() && <span style={{ color: 'var(--color-danger)' }}> This period is already over, so the client will not be able to sign in until you renew. Pick a start date of today or later.</span>}
                  </p>
                </>
              )}
            </div>
            <div className="fx-foot"><button type="submit" className="primary-btn">Save client</button></div>
          </form>
        </div>
      )}
      {renew && <RenewPopup client={renew} users={users} me={me} save={save} say={say} close={() => setRenew(null)} />}
    </>
  );
}

function Settings({ users, me, save, say }: PageProps) {
  const [name, setName] = useState<string>(me.name);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next && (await hashPassword(current)) !== me.passwordHash) return say('A valid current password is required');
    if (next && next.length < 8) return say('A valid password needs 8 characters');
    const passwordHash = next ? await hashPassword(next) : me.passwordHash;
    save(users.map((u) => (u.id === me.id ? { ...u, name: name.trim(), passwordHash } : u)));
    setCurrent('');
    setNext('');
    say('Settings saved successfully');
  };
  const backup = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([localStorage.getItem('alq_records') || '{}'], { type: 'application/json' }));
    a.download = `alqaswaa-backup-${today()}.json`;
    a.click();
  };

  const restore = async (file?: File) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const valid = Object.values(data).every(Array.isArray) && data['User Management'].some((u: UserRecord) => u.role === 'Super Admin' && u.passwordHash);
      if (!valid) throw new Error('not a backup');
      if (!window.confirm('Replace all current data with this backup?')) return;
      localStorage.setItem('alq_records', JSON.stringify(data));
      localStorage.removeItem('alq_logged');
      window.location.reload();
    } catch {
      say('This is not a valid backup file');
    }
  };

  return (
    <>
      <h1>Settings</h1>
      <form className="sa-card sa-form" onSubmit={submit}>
        <label>Your name<input required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Current password<input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
        <label>New password<input type="password" value={next} onChange={(e) => setNext(e.target.value)} /></label>
        <button type="submit" className="primary-btn">Save changes</button>
      </form>
      <div className="sa-card sa-form">
        <h3>Backup and restore</h3>
        <button type="button" className="secondary-btn" onClick={backup}>Download backup</button>
        <label>Restore from backup<input type="file" accept="application/json,.json" onChange={(e) => { restore(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <p>The backup contains all business data and password hashes. Keep it private.</p>
      </div>
    </>
  );
}

const NAV = [['/', 'Dashboard', LayoutDashboard], ['/clients', 'Clients', Users], ['/reports', 'Reports', BarChart3], ['/settings', 'Settings', Cog]] as const;

export default function SuperAdmin(props: Props) {
  const [toast, setToast] = useState('');
  const [open, setOpen] = useState(false);
  const say = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 2600); };
  const page = { ...props, say };
  return (
    <div className="sa">
      <div className="sa-top">
        <button type="button" aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></button>
        <b>Super Admin</b>
      </div>
      {open && <div className="sa-scrim" onClick={() => setOpen(false)} />}
      <aside className={open ? 'open' : ''}>
        <b>Super Admin</b>
        {NAV.map(([to, label, Icon]) => <NavLink key={to} to={to} end onClick={() => setOpen(false)}><Icon size={18} />{label}</NavLink>)}
        <button onClick={props.logout}><LogOut size={18} />Sign out</button>
      </aside>
      <main>
        <div className="sa-logout">
          <button type="button" className="icon-btn" onClick={props.logout} title="Sign out"><LogOut size={17} />Sign out</button>
        </div>
        <Routes>
          <Route path="/" element={<Dashboard {...page} />} />
          <Route path="/clients" element={<Clients {...page} />} />
          <Route path="/reports" element={<Reports {...page} />} />
          <Route path="/settings" element={<Settings {...page} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {toast && <div role="status" className={`fx-toast ${/deleted/.test(toast) ? 'delete' : /required|valid|already/.test(toast) ? 'error' : ''}`}>{toast}</div>}
    </div>
  );
}