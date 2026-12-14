import { useState, type FormEvent } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { LayoutDashboard, Users, BarChart3, Settings as Cog, LogOut } from 'lucide-react';
import { hashPassword, isExpired, phoneKey, today, type UserRecord } from '../../auth/auth';

type Props = { users: UserRecord[]; me: UserRecord; save: (u: UserRecord[]) => void; logout: () => void };
type PageProps = Props & { say: (m: string) => void };

const keyOf = (u: UserRecord) => u.email || u.phone;
const clientsOf = (users: UserRecord[]) => users.filter((u) => u.role === 'Administrator');
const staffOf = (users: UserRecord[], c: UserRecord) => users.filter((u) => u.ownerEmail === keyOf(c));
const daysLeft = (end: string) => Math.round((Date.parse(end) - Date.parse(today())) / 86400000);
const statusOf = (c: UserRecord) => (c.status === 'Inactive' ? 'Blocked' : isExpired(c) ? 'Expired' : 'Active');
const PLANS = ['Basic', 'Standard', 'Premium'];
const LABELS: Record<string, string> = { businessName: 'Business name', name: 'Owner name', email: 'Email', phone: 'Mobile number', city: 'City', password: 'Password' };

function Dashboard({ users }: Props) {
  const c = clientsOf(users);
  const active = c.filter((x) => statusOf(x) === 'Active').length;
  const soon = c.filter((x) => x.endDate && daysLeft(x.endDate) <= 30).sort((a, b) => a.endDate.localeCompare(b.endDate));
  const stats = [['Total clients', c.length], ['Active', active], ['Blocked or expired', c.length - active], ['Client staff', c.reduce((n, x) => n + staffOf(users, x).length, 0)]];
  return (
    <>
      <h1>Dashboard</h1>
      <div className="sa-stats">{stats.map(([label, value]) => <div className="sa-card" key={label}><span>{label}</span><b>{value}</b></div>)}</div>
      <div className="sa-card">
        <h3>Expired or expiring within 30 days</h3>
        {soon.length === 0 ? <p>No subscriptions need renewal.</p> : soon.map((x) => (
          <p key={x.id}>{x.businessName || x.name} · {x.endDate} · {daysLeft(x.endDate) < 0 ? 'Expired' : `${daysLeft(x.endDate)} days left`}</p>
        ))}
      </div>
      <div className="sa-card">
        <h3>Recently added clients</h3>
        {c.length === 0 ? <p>No clients yet. <NavLink to="/clients">Add your first client</NavLink>.</p>
          : c.slice(-5).reverse().map((x) => <p key={x.id}>{x.businessName || x.name} · {x.city || 'No city'} · {x.plan || 'Basic'}</p>)}
      </div>
    </>
  );
}

function Clients({ users, save, say }: PageProps) {
  const [form, setForm] = useState<UserRecord | null>(null);
  const [query, setQuery] = useState('');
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
    const { password, ...rest } = f;
    const row: UserRecord = {
      ...rest, email, phone, role: 'Administrator', status: f.status || 'Active', plan: f.plan || 'Basic',
      id: old?.id ?? Date.now(),
      createdAt: old?.createdAt ?? new Date().toISOString().slice(0, 10),
      passwordHash: password ? await hashPassword(password) : old?.passwordHash,
    };
    // keep staff linked if the client's email or mobile changes
    save(old ? users.map((u) => (u.id === old.id ? row : u.ownerEmail === keyOf(old) ? { ...u, ownerEmail: keyOf(row) } : u)) : [...users, row]);
    setForm(null);
    say(old ? 'Client updated successfully' : 'Client added successfully');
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
        <button className="primary-btn" onClick={() => setForm({ startDate: today() })}>Add client</button>
      </div>
      <input className="sa-search" placeholder="Search by business, name, mobile or city" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="sa-card sa-scroll">
        <table>
          <thead><tr>{['Business', 'Owner', 'Login', 'City', 'Plan', 'Valid till', 'Staff', 'Status', 'Actions'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td>{c.businessName || '-'}</td><td>{c.name}</td><td>{keyOf(c)}</td><td>{c.city || '-'}</td><td>{c.plan || 'Basic'}</td>
                <td>{c.endDate || 'No expiry'}</td><td>{staffOf(users, c).length}</td><td>{statusOf(c)}</td>
                <td>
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
                  <input type={k === 'password' ? 'password' : k === 'email' ? 'email' : 'text'} value={form[k] || ''}
                    required={k === 'businessName' || k === 'name' || (k === 'password' && !form.id)}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                </label>
              ))}
              <label>Start date<input type="date" value={form.startDate || ''} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label>
              <label>End date<input type="date" value={form.endDate || ''} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label>
              <label>Plan<select value={form.plan || 'Basic'} onChange={(e) => setForm({ ...form, plan: e.target.value })}>{PLANS.map((p) => <option key={p}>{p}</option>)}</select></label>
            </div>
            <div className="fx-foot"><button type="submit" className="primary-btn">Save client</button></div>
          </form>
        </div>
      )}
    </>
  );
}

function Reports({ users }: Props) {
  const c = clientsOf(users);
  const download = () => {
    const rows = [['Business', 'Owner', 'City', 'Plan', 'Staff', 'Status', 'Added on', 'Valid till'], ...c.map((x) => [x.businessName, x.name, x.city, x.plan, staffOf(users, x).length, statusOf(x), x.createdAt, x.endDate])];
    // prefix formula characters so a spreadsheet treats them as text
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'clients-report.csv';
    a.click();
  };
  return (
    <>
      <div className="sa-head"><h1>Reports</h1><button className="secondary-btn" onClick={download}>Download CSV</button></div>
      <div className="sa-card">
        <h3>Clients by plan</h3>
        {PLANS.map((p) => {
          const n = c.filter((x) => (x.plan || 'Basic') === p).length;
          return <div className="sa-bar" key={p}><span>{p}</span><i style={{ width: `${c.length ? (60 * n) / c.length : 0}%` }} /><b>{n}</b></div>;
        })}
      </div>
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
  const say = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 2600); };
  const page = { ...props, say };
  return (
    <div className="sa">
      <aside>
        <b>Super Admin</b>
        {NAV.map(([to, label, Icon]) => <NavLink key={to} to={to} end><Icon size={18} />{label}</NavLink>)}
        <button onClick={props.logout}><LogOut size={18} />Sign out</button>
      </aside>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard {...props} />} />
          <Route path="/clients" element={<Clients {...page} />} />
          <Route path="/reports" element={<Reports {...props} />} />
          <Route path="/settings" element={<Settings {...page} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {toast && <div role="status" className={`fx-toast ${/deleted/.test(toast) ? 'delete' : /required|valid|already/.test(toast) ? 'error' : ''}`}>{toast}</div>}
    </div>
  );
}