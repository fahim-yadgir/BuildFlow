import { useState, type FormEvent } from 'react';
import PermissionGrid, { roleTemplate, type Permissions } from '../../components/PermissionGrid';
import { hashPassword, phoneKey } from '../../auth/auth';
import { limitReached } from '../superadmin/subscription';
import { roles } from '../../data/mockData';
import { LOCATION_MODULES, splitLocations } from '../../lib/schema';
import './billing.css';

type Row = Record<string, any>;
type Records = Record<string, Row[]>;
type Props = { kind: 'Shops' | 'Godowns'; records: Records; businessId: unknown; ownerEmail: string; createdBy: string; save: (next: Records) => void; notify: (message: string) => void };

const staffRoles = roles.filter((r) => r !== 'Administrator');

export default function LocationsPage({ kind, records, businessId, ownerEmail, createdBy, save, notify }: Props) {
  const single = kind.slice(0, -1);
  const [form, setForm] = useState<Row | null>(null);
  const [person, setPerson] = useState<Row>({});
  const [error, setError] = useState('');

  const mine = (name: 'Shops' | 'Godowns') => (records[name] || []).filter((r) => r.businessId === businessId);
  const users = records['User Management'] || [];
  const staff = users.filter((u) => u.ownerEmail === ownerEmail);
  const sites = mine(kind);
  const personAt = (name: string) => staff.find((u) => splitLocations(u.locations).includes(`${single}: ${name}`));
  const owner = users.find((u) => u.id === businessId) as any;
  const planLimit = owner ? limitReached(owner, kind, mine('Shops').length, mine('Godowns').length) : '';

  const newPerson = () => {
    const role = single === 'Shop' ? 'Sales Staff' : 'Inventory Staff';
    return { id: 'new', name: '', phone: '', email: '', password: '', role, permissions: roleTemplate(role) };
  };
  const pick = (id: string) => {
    const found = staff.find((u) => String(u.id) === id);
    setPerson(id === 'new' ? newPerson() : found ? { ...found, password: '', permissions: found.permissions ?? roleTemplate(String(found.role)) } : {});
  };
  const open = (site?: Row) => {
    setError('');
    setForm(site ? { ...site } : { name: '', address: '', city: '', status: 'Active' });
    const assigned = site && personAt(site.name);
    setPerson(assigned ? { ...assigned, password: '', permissions: assigned.permissions ?? roleTemplate(String(assigned.role)) } : {});
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const name = String(form.name).trim();
    if (!name) return setError('Name is required.');
    if (sites.some((s) => s.id !== form.id && String(s.name).toLowerCase() === name.toLowerCase())) return setError('This name already exists.');
    if (!form.id && planLimit) return setError(planLimit);

    let account: Row | null = null;
    if (person.id) {
      const email = String(person.email ?? '').trim().toLowerCase();
      const phone = phoneKey(person.phone);
      const rest = users.filter((u) => u.id !== person.id);
      if (!String(person.name).trim()) return setError('Enter the name of the person.');
      if (!email && !phone) return setError('Enter a mobile number or email for login.');
      if (person.phone && phone.length !== 10) return setError('Enter a valid 10 digit mobile number.');
      if (email && rest.some((u) => String(u.email ?? '').toLowerCase() === email)) return setError('This email is already registered.');
      if (phone && rest.some((u) => phoneKey(u.phone) === phone)) return setError('This mobile number is already registered.');
      if (person.password && person.password.length < 8) return setError('Password needs at least 8 characters.');
      const passwordHash = person.password ? await hashPassword(person.password) : person.passwordHash;
      if (!passwordHash) return setError('Set a password for this login.');
      const { password, ...details } = person;
      const id = person.id === 'new' ? Math.max(0, ...users.map((u) => Number(u.id) || 0)) + 1 : person.id;
      account = { ownerEmail, createdBy, status: 'Active', ...details, id, email, passwordHash };
    }

    const siteId = form.id ?? Math.max(0, ...(records[kind] || []).map((s) => Number(s.id) || 0)) + 1;
    const site = { ...form, id: siteId, name, businessId, manager: account?.name ?? '' };
    const old = sites.find((s) => s.id === form.id);
    const from = old ? `${single}: ${old.name}` : '';
    const to = `${single}: ${name}`;
    const rename = (value: string) => (from && value === from ? to : value);

    const next: Records = { ...records, [kind]: [...(records[kind] || []).filter((s) => s.id !== siteId), site] };
    // A renamed location keeps its stock, bills and history
    LOCATION_MODULES.forEach((m) => {
      next[m] = (next[m] || []).map((r) => (r.businessId === businessId ? { ...r, location: rename(r.location) } : r));
    });
    ['Quotation / Estimate', 'Stock Transfers'].forEach((m) => {
      next[m] = (next[m] || []).map((r) => (r.businessId !== businessId ? r
        : m === 'Stock Transfers' ? { ...r, from: rename(r.from), to: rename(r.to) } : { ...r, location: rename(r.location) }));
    });

    // One person in charge of each location
    let accounts: Row[] = users.map((u) => u.ownerEmail !== ownerEmail ? u : {
      ...u, locations: splitLocations(u.locations).map(rename).filter((l) => l !== to).join(' | '),
    });
    if (account) {
      const current = accounts.find((u) => u.id === account!.id);
      const before = current ?? { locations: splitLocations(account.locations).map(rename).join(' | ') };
      const saved: Row = { ...account, locations: [...new Set([...splitLocations(before.locations), to])].join(' | ') };
      accounts = current ? accounts.map((u) => (u.id === saved.id ? saved : u)) : [...accounts, saved];
    }
    save({ ...next, 'User Management': accounts });
    notify(`${single} saved`);
    setForm(null);
  };

  const remove = (site: Row) => {
    const location = `${single}: ${site.name}`;
    if ((records.Inventory || []).some((r) => r.businessId === businessId && r.location === location && Number(r.quantity) > 0))
      return window.alert('Move or clear the stock here before deleting.');
    if (!window.confirm(`Delete ${site.name}?`)) return;
    save({
      ...records,
      [kind]: (records[kind] || []).filter((s) => s.id !== site.id),
      'User Management': users.map((u) => u.ownerEmail !== ownerEmail ? u : { ...u, locations: splitLocations(u.locations).filter((l) => l !== location).join(' | ') }),
    });
  };

  const text = (label: string, value: unknown, onChange: (v: string) => void, type = 'text') => (
    <div className="form-field"><label>{label}</label><input type={type} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} /></div>
  );
  const setSite = (k: string) => (v: string) => setForm({ ...form, [k]: v });
  const setWho = (k: string) => (v: string) => setPerson({ ...person, [k]: v });

  return (
    <div className="billing-page">
      <div className="billing-heading">
        <div><span className="billing-eyebrow">ADMINISTRATION</span><h1>{form ? `${form.id ? 'Edit' : 'Add'} ${single}` : kind}</h1></div>
        {form
          ? <button className="btn btn-light" onClick={() => setForm(null)}>Back to list</button>
          : <button className="btn btn-primary" disabled={!!planLimit} title={planLimit} onClick={() => open()}>+ Add {single}</button>}
      </div>

      {form ? (
        <form onSubmit={submit}>
          <section className="billing-section">
            <h2>{single} details</h2>
            <div className="billing-form-grid">
              {text('Name *', form.name, setSite('name'))}
              {text('Address', form.address, setSite('address'))}
              {text('City', form.city, setSite('city'))}
              {single === 'Shop' ? text('Phone', form.phone, setSite('phone'), 'tel') : text('Capacity', form.capacity, setSite('capacity'))}
              <div className="form-field"><label>Status</label><select value={form.status} onChange={(e) => setSite('status')(e.target.value)}><option>Active</option><option>Inactive</option></select></div>
            </div>
          </section>
          <section className="billing-section">
            <h2>Person in charge and login</h2>
            <div className="billing-form-grid">
              <div className="form-field"><label>Person</label>
                <select value={String(person.id ?? '')} onChange={(e) => pick(e.target.value)}>
                  <option value="">No one yet</option>
                  <option value="new">+ Create new login</option>
                  {staff.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
                </select>
              </div>
              {person.id && <>
                {text('Full name *', person.name, setWho('name'))}
                {text('Mobile (login)', person.phone, setWho('phone'), 'tel')}
                {text('Email (login)', person.email, setWho('email'), 'email')}
                {text(person.id === 'new' ? 'Password *' : 'New password (optional)', person.password, setWho('password'), 'password')}
                <div className="form-field"><label>Role</label>
                  <select value={person.role} onChange={(e) => setPerson({ ...person, role: e.target.value, permissions: roleTemplate(e.target.value) })}>
                    {staffRoles.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </div>
              </>}
            </div>
            {person.id && <PermissionGrid value={person.permissions} onChange={(permissions: Permissions) => setPerson({ ...person, permissions })} />}
          </section>
          {error && <div className="billing-message error"><span>{error}</span></div>}
          <button type="submit" className="btn btn-primary save-order-btn">Save {single}</button>
        </form>
      ) : (
        <section className="billing-section">
          <div className="billing-table-wrap"><table className="billing-table">
            <thead><tr><th>Name</th><th>City</th><th>Person in charge</th><th>Login</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {sites.map((s) => {
                const who = personAt(s.name);
                return (
                  <tr key={s.id}><td><strong>{s.name}</strong></td><td>{s.city || '—'}</td><td>{who ? `${who.name} (${who.role})` : 'Not assigned'}</td><td>{who?.phone || who?.email || '—'}</td><td>{s.status}</td>
                    <td><div className="order-actions"><button onClick={() => open(s)}>Edit</button><button className="danger-link" onClick={() => remove(s)}>Delete</button></div></td></tr>
                );
              })}
              {!sites.length && <tr><td colSpan={6} className="empty-table">Nothing added yet.</td></tr>}
            </tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}