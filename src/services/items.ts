import { unitChoices, unitFactor, round3 } from './units';
// Items and inventory are one thing: Products holds the item details, Inventory holds its quantity per shop or godown
type Row = Record<string, any>;
type Records = Record<string, Row[]>;

const key = (v: unknown) => String(v ?? '').trim().toLowerCase();
const SHARED = ['brand', 'category', 'unit', 'hsnCode', 'gstRate'];
const statusFor = (q: number) => (q > 0 ? 'In Stock' : 'Out of Stock');
const nextId = (rows: Row[]) => Math.max(0, ...rows.map((r) => Number(r.id) || 0)) + 1;

// Stock that has no item yet (old data or a new purchase) gets one
export function addMissingItems(records: Records): Records {
  const products = [...(records.Products || [])];
  (records.Inventory || []).forEach((s) => {
    if (!key(s.product)) return;
    if (products.some((p) => key(p.name) === key(s.product) && (!p.businessId || p.businessId === s.businessId))) return;
    const details = Object.fromEntries(SHARED.map((k) => [k, s[k] ?? '']));
    products.push({ ...details, id: nextId(products), name: s.product, status: 'Active', businessId: s.businessId });
  });
  return { ...records, Products: products };
}

export const withStock = (items: Row[], stock: Row[]) =>
  items.map((item) => {
    const rows = stock.filter((s) => key(s.product) === key(item.name));
    const total = rows.reduce((n, s) => n + (Number(s.quantity) || 0), 0);
    const other = unitChoices(item)[1];
    const converted = other ? ` (total ≈ ${round3(total / unitFactor(item, other))} ${other})` : '';
    return { ...item, stockAt: (rows.map((s) => `${s.location}: ${s.quantity}`).join(', ') || '—') + converted, stock: total };
  });

// After items are edited or deleted, the stock rows follow
export function syncStock(stock: Row[], before: Row[], after: Row[]): Row[] {
  return stock.flatMap((s) => {
    const old = before.find((p) => key(p.name) === key(s.product));
    if (!old) return [s];
    const item = after.find((p) => p.id === old.id);
    if (!item) return [];
    const details = Object.fromEntries(SHARED.map((k) => [k, item[k] ?? s[k]]));
    return [{ ...s, ...details, product: item.name }];
  });
}

export function setStock(stock: Row[], item: Row, location: string, quantity: number, businessId: unknown): Row[] {
  const match = (s: Row) => s.businessId === businessId && s.location === location && key(s.product) === key(item.name);
  const details = Object.fromEntries(SHARED.map((k) => [k, item[k] ?? '']));
  const old = stock.find(match);
  const row = { id: nextId(stock), price: 0, ...old, ...details, product: item.name, location, businessId, quantity, status: statusFor(quantity) };
  return [...stock.filter((s) => !match(s)), row];
}