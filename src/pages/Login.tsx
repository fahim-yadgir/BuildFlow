import { useEffect, useState } from 'react';
import { Truck } from 'lucide-react';
import type { RoleName } from '../rbac/rbac';
import { authenticate, hashPassword, hasSuperAdmin, type UserRecord } from '../auth/auth';
import { PORTALS, portal, portalOf } from '../auth/portal';

const STAGES = ['Order confirmed', 'Stock loaded', 'Truck on the way', 'Delivered to retailer'];

export default function Login({ users, onLogin, onSetup }: {
  users: UserRecord[];
  onLogin: (r: RoleName, id: string) => void;
  onSetup: (u: UserRecord) => void;
}) {
  const setup = !hasSuperAdmin(users);
  const [name, setName] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const t = window.setInterval(() => setStage((s) => (s + 1) % STAGES.length), 2000);
    return () => window.clearInterval(t);
  }, []);

  const signIn = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    setError('');
    if (setup) {
      if (password.length < 8) return setError('Use at least 8 characters for the password');
      const user = { id: 1, name: name.trim(), email: login.trim().toLowerCase(), phone: '', role: 'Super Admin', status: 'Active', passwordHash: await hashPassword(password) };
      onSetup(user);
      return onLogin('Super Admin', '1');
    }
    setBusy(true);
    const result = await authenticate(users, login, password);
    if ('error' in result) {
      setBusy(false);
      return setError(result.error);
    }
    const found = result.user;
    if (portal && portalOf(found.role) !== portal) {
      setBusy(false);
      return setError(`This is the ${PORTALS[portal]} sign in. Open /${portalOf(found.role)} for your account`);
    }
    onLogin(found.role as RoleName, String(found.id));
  };

  return (
    <div className="lg">
      <div className="lg-art">
        <b>Al-Qaswaa Marketing</b>
        <div>
          <h1>Cement and steel, tracked from order to delivery.</h1>
          <div className="lg-route"><Truck className="lg-truck" size={40} /></div>
          <div className="lg-ends"><span>Depot</span><span>Retailer</span></div>
          <p className="lg-status" key={stage}>{STAGES[stage]}</p>
        </div>
        <small>© 2026 Al-Qaswaa Marketing</small>
      </div>
      <div className="lg-panel">
        <form className="lg-card" onSubmit={signIn}>
          <h2>{setup ? 'Create Super Admin' : portal ? `${PORTALS[portal]} sign in` : 'Sign in'}</h2>
          {setup && <label>Full name<input required autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>}
          <label>{setup ? 'Email' : 'Email or mobile number'}<input type={setup ? 'email' : 'text'} required autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} /></label>
          <label>Password<input type={show ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <button type="button" className="text-btn" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} password</button>
          {error && <p className="lg-error" role="alert">{error}</p>}
          <button type="submit" className="primary-btn full" disabled={busy}>{setup ? 'Create account' : busy ? 'Signing in...' : 'Sign in'}</button>
          <small>{setup ? 'This is done only once.' : 'Ask your admin if you do not have an account.'}</small>
        </form>
      </div>
    </div>
  );
}