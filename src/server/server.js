import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const policies = read('../src/rbac/policy.json');
const db = read('./seed.json'); // in memory: replace with a real database
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const PASSWORD = process.env.DEMO_PASSWORD;
if (!PASSWORD) throw new Error('Set DEMO_PASSWORD before starting');

const sign = (v) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
const app = express();
app.use(express.json());

app.post('/api/login', (req, res) => {
  const { email, password } = req.body ?? {};
  const role = Object.keys(policies).find((r) => policies[r].email === email);
  if (!role || password !== PASSWORD) return res.status(401).json({ error: 'Invalid credentials' });
  const body = Buffer.from(JSON.stringify({ role, exp: Date.now() + 8 * 3600e3 })).toString('base64url');
  res.json({ token: `${body}.${sign(body)}`, role });
});

app.use('/api', (req, res, next) => {
  const [body, sig = ''] = (req.headers.authorization || '').replace('Bearer ', '').split('.');
  const good = body && sig.length === 43 && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(sign(body)));
  const data = good && JSON.parse(Buffer.from(body, 'base64url'));
  if (!data || data.exp < Date.now()) return res.status(401).json({ error: 'Login required' });
  req.role = data.role;
  req.user = policies[data.role];
  next();
});

const allow = (flag) => (req, res, next) => {
  const name = req.params.module;
  const flags = req.user.modules['*'] ?? req.user.modules[name] ?? '';
  if (!Object.hasOwn(db, name) || !flags.includes(flag)) return res.status(403).json({ error: 'Forbidden' });
  next();
};

const OWNER = ['ownerEmail', 'createdBy', 'salesRep', 'assignedTo', 'driver'];
const mine = (user, row) => {
  if (user.scope === 'all') return true;
  const tags = OWNER.map((k) => row[k]).filter(Boolean);
  if (!tags.length) return 'minPrice' in row; // only the price list is shared
  return tags.includes(user.email) || tags.includes(user.name);
};
const HIDE = { Driver: ['freight'] };
const clean = (role, row) => Object.fromEntries(Object.entries(row).filter(([k]) => !HIDE[role]?.includes(k)));

// Fields the client may never set; drivers may only report delivery progress
const input = (req) => Object.fromEntries(Object.entries(req.body ?? {}).filter(([k, v]) =>
  req.role === 'Driver' ? ['status', 'delivered'].includes(k)
    : !['id', ...OWNER.slice(0, 3)].includes(k) && !(k === 'status' && v === 'Approved')));
const find = (req) => db[req.params.module].find((r) => r.id === Number(req.params.id) && mine(req.user, r));

app.get('/api/:module', allow('v'), (req, res) =>
  res.json(db[req.params.module].filter((r) => mine(req.user, r)).map((r) => clean(req.role, r))));

app.post('/api/:module', allow('c'), (req, res) => {
  const rows = db[req.params.module];
  const row = { ...input(req), id: Math.max(0, ...rows.map((r) => r.id)) + 1, ownerEmail: req.user.email, createdBy: req.user.name };
  rows.push(row);
  res.status(201).json(clean(req.role, row));
});

app.put('/api/:module/:id', allow('e'), (req, res) => {
  const row = find(req);
  if (!row) return res.status(404).json({ error: 'Not found' });
  Object.assign(row, input(req));
  res.json(clean(req.role, row));
});

app.post('/api/:module/:id/approve', allow('a'), (req, res) => {
  const row = find(req);
  if (!row) return res.status(404).json({ error: 'Not found' });
  row.status = 'Approved';
  res.json(row);
});

app.delete('/api/:module/:id', allow('d'), (req, res) => {
  const row = find(req);
  if (!row) return res.status(404).json({ error: 'Not found' });
  db[req.params.module].splice(db[req.params.module].indexOf(row), 1);
  res.status(204).end();
});

app.listen(4000, () => console.log('API on http://localhost:4000'));