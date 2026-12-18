import { useEffect, useState } from 'react';
import { Truck, ShieldCheck } from 'lucide-react';
import type { RoleName } from '../rbac/rbac';
import {
  authenticate,
  hashPassword,
  hasSuperAdmin,
  phoneKey,
  type UserRecord,
} from '../auth/auth';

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
      const cleanPhone = phoneKey(login);

      if (!cleanName) {
        setError('Please enter your full name.');
        return;
      }

      if (cleanPhone.length !== 10) {
        setError('Please enter a valid 10 digit mobile number.');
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
          email: '',
          phone: cleanPhone,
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

    if (phoneKey(login).length !== 10 || !password) {
      setError('Enter your 10 digit mobile number and password.');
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

      // The account decides the workspace, so nobody has to pick a role
      const found = result.user;

      onLogin(
        found.role as RoleName,
        String(found.id)
      );
    } catch {
      setError('Something went wrong while signing in.');
      setBusy(false);
    }
  };

  const heading = setup ? 'Create Super Admin' : 'Al-Qaswaa ERP Sign In';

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
              : 'Sign in with your mobile number and password.'}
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
            Mobile number

            <input
              type="tel"
              inputMode="numeric"
              required
              autoFocus={!setup}
              autoComplete="username"
              value={login}
              onChange={(event) =>
                setLogin(event.target.value.replace(/\D/g, '').slice(0, 10))
              }
              placeholder="Enter 10 digit mobile number"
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
              : 'Ask your Business Owner to create or activate your account.'}
          </small>
        </form>
      </div>
    </div>
  );
}