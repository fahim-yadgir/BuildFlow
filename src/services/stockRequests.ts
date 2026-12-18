// A shop or godown asks another location for stock. The supplying location sends it, and the stock moves then.
type Row = Record<string, any>;

export const itemKey = (r: Row) => `${String(r.product ?? '').trim().toLowerCase()}|${String(r.unit ?? '').trim().toLowerCase()}`;
const round = (n: number) => Math.round(n * 1000) / 1000;
const statusFor = (n: number) => (n > 0 ? 'In Stock' : 'Out of Stock');

export const stockAt = (inventory: Row[], location: string, key: string) =>
  round(inventory.filter((r) => r.location === location && itemKey(r) === key).reduce((n, r) => n + (Number(r.quantity) || 0), 0));

export const nextRequestNo = (requests: Row[]) => {
  const year = new Date().getFullYear();
  const used = requests.map((r) => Number(String(r.requestNo || '').split('-').pop()) || 0);
  return `SR-${year}-${String(Math.max(0, ...used) + 1).padStart(4, '0')}`;
};

// Takes the quantity out of the supplying location and adds it to the requesting one
export function moveStock(inventory: Row[], from: string, to: string, key: string, quantity: number): { inventory: Row[] } | { error: string } {
  const source = inventory.find((r) => r.location === from && itemKey(r) === key);
  if (!source) return { error: 'This item has no stock at the supplying location.' };
  if (!(quantity > 0)) return { error: 'Enter a quantity greater than zero.' };
  if (quantity > stockAt(inventory, from, key)) return { error: `Only ${stockAt(inventory, from, key)} available at ${from}.` };

  let left = quantity;
  const next = inventory.map((r) => {
    if (r.location !== from || itemKey(r) !== key) return r;
    const taken = Math.min(left, Number(r.quantity) || 0);
    left = round(left - taken);
    const rest = round((Number(r.quantity) || 0) - taken);
    return { ...r, quantity: rest, status: statusFor(rest) };
  });
  const at = next.findIndex((r) => r.location === to && itemKey(r) === key);
  if (at >= 0) {
    const total = round((Number(next[at].quantity) || 0) + quantity);
    next[at] = { ...next[at], quantity: total, status: statusFor(total) };
  } else {
    next.push({ ...source, id: Date.now(), location: to, quantity, status: statusFor(quantity) });
  }
  return { inventory: next };
}
