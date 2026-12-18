import { nextNoteNo } from './creditNotes';
// Dispatch, delivery, short delivery and freight rules for Logistics
type Row = Record<string, any>;
type Records = Record<string, Row[]>;

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const r2 = (n: number) => Math.round(n * 100) / 100;
const same = (a: unknown, b: unknown) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
export const orderNoOf = (r: Row) => String(r.order || r.orderId || r.id);

export type LinePlan = { line: Row; ordered: number; dispatched: number; pending: number };

// For every invoice line: how much was ordered, how much is already on a vehicle, and how much is left
export function linePlan(lines: Row[], tracking: Row[], orderNo: string): LinePlan[] {
  const active = tracking.filter((t) => String(t.order) === orderNo && t.status !== 'Cancelled');
  // Dispatches made before partial dispatch existed covered the whole order
  const wholeOrder = active.some((t) => !t.lines);
  const sent = active.flatMap((t) => t.lines || []);
  return lines.map((line) => {
    const ordered = Number(line.quantity) || 0;
    const dispatched = wholeOrder ? ordered : r3(sent.filter((l) => String(l.lineId) === String(line.id)).reduce((n, l) => n + (Number(l.quantity) || 0), 0));
    return { line, ordered, dispatched, pending: r3(Math.max(0, ordered - dispatched)) };
  });
}

export function orderStatusFor(lines: Row[], tracking: Row[], orderNo: string): string {
  const active = tracking.filter((t) => String(t.order) === orderNo && t.status !== 'Cancelled');
  if (!active.length) return 'Approved';
  if (linePlan(lines, tracking, orderNo).some((p) => p.pending > 0)) return 'Partly Dispatched';
  return active.every((t) => t.status === 'Delivered') ? 'Delivered' : 'Dispatched';
}

function refreshOrder(records: Records, orderNo: string): Records {
  const lines = (records['Sales Orders'] || []).filter((r) => orderNoOf(r) === orderNo);
  if (!lines.length || lines[0].status === 'Cancelled') return records;
  const status = orderStatusFor(lines, records['Dispatch Tracking'] || [], orderNo);
  return { ...records, 'Sales Orders': (records['Sales Orders'] || []).map((r) => (orderNoOf(r) === orderNo ? { ...r, status } : r)) };
}

// Freight is an expense, and it is owed to the transporter. One expense row per transport entry
export function freightExpenses(expenses: Row[], transport: Row): Row[] {
  const id = `EXP-FRT-${transport.id}`;
  const rest = expenses.filter((e) => e.id !== id);
  const amount = Number(transport.freight) || 0;
  if (!(amount > 0) || transport.status === 'Cancelled') return rest;
  return [...rest, {
    id, transportId: transport.id, date: transport.date, category: 'Freight / Loading', amount, mode: 'Freight',
    location: transport.location, description: `Freight - ${transport.vehicle} (${transport.transporter})`, status: 'Approved', businessId: transport.businessId,
  }];
}

type DispatchForm = { date: string; window: string; driver: string; vehicle: string; transporter: string; freight: string; deliveryAddress: string };

export function createDispatch(records: Records, orderNo: string, picks: Record<string, string>, form: DispatchForm, who: { businessId: unknown; createdBy: string }) {
  const lines = (records['Sales Orders'] || []).filter((r) => orderNoOf(r) === orderNo);
  const plan = linePlan(lines, records['Dispatch Tracking'] || [], orderNo);
  const chosen = plan.map((p) => ({ p, qty: r3(Number(picks[String(p.line.id)]) || 0) })).filter((x) => x.qty > 0);
  if (!chosen.length) return { error: 'Enter the quantity to dispatch' };
  const over = chosen.find((x) => x.qty > x.p.pending);
  if (over) return { error: `Only ${over.p.pending} ${over.p.line.unit || ''} of ${over.p.line.product} is left to dispatch` };

  const now = Date.now();
  const delivery = `DLV-${String(now).slice(-4)}`;
  const reference = `DSP-${String(now).slice(-4)}`;
  const first = chosen[0].p.line;
  const base = { businessId: who.businessId, location: first.location || '', order: orderNo, retailer: first.retailer || first.partnerName || 'Customer', date: form.date, driver: form.driver.trim(), assignedTo: form.driver.trim(), vehicle: form.vehicle.trim().toUpperCase(), createdBy: who.createdBy };
  const quantity = r3(chosen.reduce((n, x) => n + x.qty, 0));

  const tracking = {
    ...base, id: now + 1, reference, delivery, deliveryAddress: form.deliveryAddress.trim(),
    ordered: r3(plan.reduce((n, p) => n + p.ordered, 0)), dispatched: quantity, delivered: 0, short: 0, status: 'In Transit',
    lines: chosen.map((x) => ({
      lineId: x.p.line.id, product: x.p.line.product, location: x.p.line.location, unit: x.p.line.unit, quantity: x.qty, delivered: 0,
      rate: r2(((Number(x.p.line.total) || 0) - (Number(x.p.line.chargesTotal) || 0)) / (Number(x.p.ordered) || 1)),
    })),
  };
  const schedule = { ...base, id: now, delivery, window: form.window, status: 'Scheduled' };
  const transport = { ...base, id: now + 2, delivery, transporter: form.transporter, freight: Number(form.freight) || 0, status: 'In Transit' };

  const next: Records = {
    ...records,
    'Delivery Scheduling': [...(records['Delivery Scheduling'] || []), schedule],
    'Dispatch Tracking': [...(records['Dispatch Tracking'] || []), tracking],
    Transportation: [...(records.Transportation || []), transport],
    Expenses: freightExpenses(records.Expenses || [], transport),
  };
  return { records: refreshOrder(next, orderNo), reference, delivery };
}

type Settle = { returnStock: boolean; creditNote: boolean };

// Short quantity can go back to stock, and the customer's bill can be reduced by a credit note
export function updateDelivery(records: Records, trackingId: unknown, delivered: Record<string, string> | string, status: string, settle: Settle, createdBy: string) {
  const t = (records['Dispatch Tracking'] || []).find((r) => r.id === trackingId);
  if (!t) return { error: 'Dispatch not found' };
  let lines: Row[] | undefined = t.lines;
  let total: number;
  if (lines && typeof delivered !== 'string') {
    lines = lines.map((l) => ({ ...l, delivered: r3(Math.max(0, Number(delivered[String(l.lineId)]) || 0)) }));
    total = r3(lines.reduce((n, l) => n + l.delivered, 0));
  } else total = r3(Number(delivered));
  const dispatched = Number(t.dispatched ?? t.ordered) || 0;
  let next: Records = { ...records };
  let patch: Row = { delivered: total, short: r3(dispatched - total), status, ...(lines ? { lines } : {}) };

  if (lines && status === 'Delivered') {
    const shorts = lines.map((l): Row => ({ ...l, short: r3(l.quantity - l.delivered) })).filter((l) => l.short > 0);
    const returned: Row[] = [];
    if (settle.returnStock && shorts.length) {
      let inventory = [...(records.Inventory || [])];
      shorts.forEach((l, i) => {
        const at = inventory.findIndex((r) => r.businessId === t.businessId && r.location === l.location && same(r.product, l.product));
        if (at >= 0) inventory[at] = { ...inventory[at], quantity: r3((Number(inventory[at].quantity) || 0) + l.short), status: 'In Stock' };
        else inventory = [...inventory, { id: Date.now() + i, product: l.product, unit: l.unit, location: l.location, quantity: l.short, status: 'In Stock', businessId: t.businessId }];
        returned.push({ product: l.product, location: l.location, unit: l.unit, quantity: l.short });
      });
      next.Inventory = inventory;
    }
    let credit = 0;
    if (settle.creditNote && shorts.length) {
      credit = r2(shorts.reduce((n, l) => n + l.short * (Number(l.rate) || 0), 0));
      const order = (records['Sales Orders'] || []).find((r) => orderNoOf(r) === String(t.order));
      if (credit > 0 && order?.partnerId !== undefined) {
        const notes = (records['Credit Notes'] || []).filter((n) => n.businessId === t.businessId);
        next['Credit Notes'] = [...(records['Credit Notes'] || []), {
          id: `CN-${Date.now()}`, noteNo: nextNoteNo(notes), date: new Date().toISOString().slice(0, 10), partyId: order.partnerId, partyName: order.partnerName || order.retailer,
          order: t.order, amount: credit, reason: `Short delivery ${t.reference}`, source: 'Short delivery', location: t.location, status: 'Issued', businessId: t.businessId, createdBy,
        }];
      }
    }
    patch = { ...patch, settled: true, returned, creditAmount: credit };
  }

  next['Dispatch Tracking'] = (records['Dispatch Tracking'] || []).map((r) => (r.id === t.id ? { ...r, ...patch } : r));
  next['Delivery Scheduling'] = (records['Delivery Scheduling'] || []).map((r) => (r.delivery && r.delivery === t.delivery ? { ...r, status } : r));
  if (status === 'Delivered') next.Transportation = (records.Transportation || []).map((r) => (r.delivery && r.delivery === t.delivery ? { ...r, status: 'Completed' } : r));
  return { records: refreshOrder(next, String(t.order)) };
}

export function cancelDispatch(records: Records, trackingId: unknown) {
  const t = (records['Dispatch Tracking'] || []).find((r) => r.id === trackingId);
  if (!t || t.status === 'Delivered') return { error: 'A delivered dispatch cannot be cancelled' };
  const trips = (records.Transportation || []).filter((r) => r.delivery && r.delivery === t.delivery);
  let expenses = records.Expenses || [];
  trips.forEach((trip) => { expenses = freightExpenses(expenses, { ...trip, status: 'Cancelled' }); });
  const mark = (rows: Row[] | undefined, key: 'id' | 'delivery') => (rows || []).map((r) => ((key === 'id' ? r.id === t.id : r.delivery && r.delivery === t.delivery) ? { ...r, status: 'Cancelled' } : r));
  const next: Records = {
    ...records, Expenses: expenses,
    'Dispatch Tracking': mark(records['Dispatch Tracking'], 'id'),
    'Delivery Scheduling': mark(records['Delivery Scheduling'], 'delivery'),
    Transportation: mark(records.Transportation, 'delivery'),
  };
  return { records: refreshOrder(next, String(t.order)) };
}