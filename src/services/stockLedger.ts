// The stock ledger is built from purchases, sales, transfers and adjustments, so it needs no separate entry
type Row = Record<string, any>;
export type LedgerLine = { date: string; type: string; ref: string; party: string; location: string; qtyIn: number; qtyOut: number; balance: number };

const same = (a: unknown, b: unknown) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

export function buildLedger(records: Record<string, Row[]>, businessId: unknown, product: string, location: string): LedgerLine[] {
  const mine = (name: string) => (records[name] || []).filter((r) => r.businessId === businessId && same(r.product, product));
  const here = (l: unknown) => !location || l === location;
  const lines: Omit<LedgerLine, 'balance'>[] = [];
  const add = (date: unknown, type: string, ref: unknown, party: unknown, loc: unknown, qty: number) => {
    if (!qty || !here(loc)) return;
    lines.push({ date: String(date || ''), type, ref: String(ref || ''), party: String(party || ''), location: String(loc || ''), qtyIn: qty > 0 ? qty : 0, qtyOut: qty < 0 ? -qty : 0 });
  };

  mine('Procurement').filter((r) => r.stockApplied && r.status === 'Received')
    .forEach((r) => add(r.date, 'Purchase', r.reference || r.billId, r.supplier, r.location, Number(r.quantity)));
  mine('Sales Orders').filter((r) => r.stockApplied && r.status !== 'Cancelled')
    .forEach((r) => add(r.date, 'Sale', r.order || r.orderId, r.retailer || r.partnerName, r.location, -Number(r.quantity)));
  mine('Stock Transfers').forEach((r) => {
    add(r.date, 'Transfer out', `To ${r.to}`, '', r.from, -Number(r.quantity));
    add(r.date, 'Transfer in', `From ${r.from}`, '', r.to, Number(r.quantity));
  });
  mine('Stock Adjustments').forEach((r) => add(r.date, 'Adjustment', r.reason, r.createdBy, r.location, Number(r.newQty) - Number(r.previousQty)));

  (records['Dispatch Tracking'] || []).filter((t) => t.businessId === businessId).forEach((t) =>
    (t.returned || []).filter((r: Row) => same(r.product, product))
      .forEach((r: Row) => add(t.date, 'Short delivery return', t.reference, t.retailer, r.location, Number(r.quantity))));
  lines.sort((a, b) => a.date.localeCompare(b.date));
  const now = (records.Inventory || [])
    .filter((r) => r.businessId === businessId && same(r.product, product) && here(r.location))
    .reduce((n, r) => n + (Number(r.quantity) || 0), 0);
  const net = lines.reduce((n, l) => n + l.qtyIn - l.qtyOut, 0);
  // Stock that was there before these records started (old data) is shown as the first line
  const start = Math.round((now - net) * 1000) / 1000;
  const all = start ? [{ date: '', type: 'Earlier balance', ref: '', party: '', location, qtyIn: start > 0 ? start : 0, qtyOut: start < 0 ? -start : 0 }, ...lines] : lines;
  let balance = 0;
  return all.map((l) => ({ ...l, balance: (balance = Math.round((balance + l.qtyIn - l.qtyOut) * 1000) / 1000) }));
}