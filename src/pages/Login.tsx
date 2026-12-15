
import { useEffect, useState } from 'react';
import { Truck, ShieldCheck } from 'lucide-react';
import type { RoleName } from '../rbac/rbac';
import {
  authenticate,
  hashPassword,
  hasSuperAdmin,
  type UserRecord,
} from '../auth/auth';
import {
  PORTALS,
  portal,
  portalOf,
} from '../auth/portal';

const STAGES = [
  'Order confirmed',
  'Stock loaded',
  'Truck on the way',
  'Delivered to retailer',
];

type LoginProps = {
  users: UserRecord[];
  onLogin: (role: RoleName, id: string) => void;
  onSetup: (user: UserRecord) => void;
};

export default function Login({
  users,
  onLogin,
  onSetup,
}: LoginProps) {
  const setup = !hasSuperAdmin(users);

  const [name, setName] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStage((current) => (current + 1) % STAGES.length);
    }, 2000);

    return () => window.clearInterval(timer);
  }, []);

  const signIn = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setError('');

    if (busy) return;

    if (setup) {
      const cleanName = name.trim();
      const cleanEmail = login.trim().toLowerCase();

      if (!cleanName) {
        setError('Please enter your full name.');
        return;
      }

      if (!cleanEmail || !cleanEmail.includes('@')) {
        setError('Please enter a valid email address.');
        return;
      }

      if (password.length < 8) {
        setError('Use at least 8 characters for the password.');
        return;
      }

      setBusy(true);

      try {
        const user: UserRecord = {
          id: 1,
          name: cleanName,
          email: cleanEmail,
          phone: '',
          role: 'Super Admin',
          status: 'Active',
          passwordHash: await hashPassword(password),
        };

        onSetup(user);
        onLogin('Super Admin', '1');
      } catch {
        setError('Unable to create the Super Admin account.');
        setBusy(false);
      }

      return;
    }

    if (!login.trim() || !password) {
      setError('Enter your login ID and password.');
      return;
    }

    setBusy(true);

    try {
      const result = await authenticate(
        users,
        login,
        password
      );

      if ('error' in result) {
        setError(result.error);
        setBusy(false);
        return;
      }

      const found = result.user;
      const userPortal = portalOf(found.role);

      if (portal && userPortal !== portal) {
        setError(
          `This is the ${PORTALS[portal]} sign-in page. ` +
          `Please open /${userPortal} to sign in to your account.`
        );

        setBusy(false);
        return;
      }

      onLogin(
        found.role as RoleName,
        String(found.id)
      );
    } catch {
      setError('Something went wrong while signing in.');
      setBusy(false);
    }
  };

  const heading = setup
    ? 'Create Super Admin'
    : portal
      ? `${PORTALS[portal]} Sign In`
      : 'Al-Qaswaa ERP Sign In';

  return (
    <div className="lg">
      <div className="lg-art">
        <b>Al-Qaswaa Marketing</b>

        <div>
          <h1>
            Cement and steel, tracked from order to delivery.
          </h1>

          <div className="lg-route">
            <Truck className="lg-truck" size={40} />
          </div>

          <div className="lg-ends">
            <span>Depot</span>
            <span>Retailer</span>
          </div>

          <p className="lg-status" key={stage}>
            {STAGES[stage]}
          </p>
        </div>

        <small>© 2026 Al-Qaswaa Marketing</small>
      </div>

      <div className="lg-panel">
        <form className="lg-card" onSubmit={signIn}>
          <div className="login-icon">
            <ShieldCheck size={25} />
          </div>

          <h2>{heading}</h2>

          <p className="login-description">
            {setup
              ? 'Create the primary account to configure and manage your ERP.'
              : portal
                ? `Sign in to the ${PORTALS[portal]} workspace using your assigned account.`
                : 'Sign in using the account created by your administrator.'}
          </p>

          {setup && (
            <label>
              Full name
              <input
                required
                autoFocus
                autoComplete="name"
                value={name}
                onChange={(event) =>
                  setName(event.target.value)
                }
              />
            </label>
          )}

          <label>
            {setup ? 'Email address' : 'Email or mobile number'}

            <input
              type={setup ? 'email' : 'text'}
              required
              autoComplete="username"
              value={login}
              onChange={(event) =>
                setLogin(event.target.value)
              }
              placeholder={
                setup
                  ? 'Enter email address'
                  : 'Enter email or mobile number'
              }
            />
          </label>

          <label>
            Password

            <input
              type={show ? 'text' : 'password'}
              required
              autoComplete={
                setup ? 'new-password' : 'current-password'
              }
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
            />
          </label>

          <button
            type="button"
            className="text-btn"
            onClick={() => setShow((current) => !current)}
          >
            {show ? 'Hide' : 'Show'} password
          </button>

          {error && (
            <p className="lg-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="primary-btn full"
            disabled={busy}
          >
            {busy
              ? setup
                ? 'Creating account...'
                : 'Signing in...'
              : setup
                ? 'Create account'
                : 'Sign in'}
          </button>

          <small>
            {setup
              ? 'Initial Super Admin setup is available only once.'
              : 'Ask your Administrator to create or activate your account.'}
          </small>
        </form>
      </div>
    </div>
  );
}
