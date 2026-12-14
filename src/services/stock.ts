type Row = Record<string, any>;

const same = (a: unknown, b: unknown) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const round = (n: number) => Math.round(n * 1000) / 1000;
const usage = (b?: Row) => (b && b.status !== 'Cancelled' ? `${b.location}|${b.product}|${Number(b.quantity) || 0}` : '');

export const availableStock = (stock: Row[], location: string, product: string) =>
  round(stock.filter((s) => s.location === location && same(s.product, product)).reduce((n, s) => n + (Number(s.quantity) || 0), 0));

// amount > 0 takes stock out, amount < 0 puts it back
function move(stock: Row[], location: string, product: string, amount: number) {
  let left = amount;
  return stock.map((s) => {
    if (!left || s.location !== location || !same(s.product, product)) return s;
    const have = Number(s.quantity) || 0;
    const change = left > 0 ? Math.min(left, have) : left;
    left = round(left - change);
    const quantity = round(have - change);
    return { ...s, quantity, status: quantity > 0 ? 'In Stock' : 'Out of Stock' };
  });
}

// Compares bills before and after a change and returns the updated stock and bills
export function applyBills(stock: Row[], before: Row[], after: Row[]) {
  let next = stock;
  const changed = (a?: Row, b?: Row) => usage(a) !== usage(b);
  before.forEach((old) => {
    if (old.stockApplied && changed(old, after.find((b) => b.id === old.id)))
      next = move(next, old.location, old.product, -(Number(old.quantity) || 0));
  });
  const bills = after.map((bill) => {
    if (!changed(before.find((b) => b.id === bill.id), bill)) return bill;
    if (!usage(bill)) return { ...bill, stockApplied: false };
    next = move(next, bill.location, bill.product, Number(bill.quantity) || 0);
    return { ...bill, stockApplied: true };
  });
  return { stock: next, bills };
}

const received = (p?: Row) => (p && p.status === 'Received' ? `${p.location}|${p.product}|${Number(p.quantity) || 0}` : '');

// Received purchases add stock; changing or deleting one reverses it
export function applyPurchases(stock: Row[], before: Row[], after: Row[]) {
  let next = stock;
  before.forEach((old) => {
    if (old.stockApplied && received(old) !== received(after.find((p) => p.id === old.id)))
      next = move(next, old.location, old.product, Number(old.quantity) || 0);
  });
  const purchases = after.map((p, i) => {
    if (received(before.find((o) => o.id === p.id)) === received(p)) return p;
    if (!received(p)) return { ...p, stockApplied: false };
    const quantity = Number(p.quantity) || 0;
    const at = next.findIndex((s) => s.location === p.location && same(s.product, p.product));
    if (at < 0) {
      next = [...next, { id: Date.now() + i, product: p.product, brand: p.brand, category: '', unit: p.unit, quantity, price: p.rate, location: p.location, status: 'In Stock' }];
    } else {
      next = next.map((s, j) => (j === at ? { ...s, quantity: round((Number(s.quantity) || 0) + quantity), status: 'In Stock' } : s));
    }
    return { ...p, stockApplied: true };
  });
  return { stock: next, purchases };
}