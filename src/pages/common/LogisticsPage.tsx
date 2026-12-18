import { useState, type FormEvent } from 'react';
import Status from '../../components/Status';
import { money } from '../../lib/schema';
import { withBalances } from '../../services/ledger';
import { isCustomer, isSupplier } from '../../services/parties';
import { createDispatch, updateDelivery, cancelDispatch, linePlan, orderStatusFor, freightExpenses, orderNoOf } from '../../services/logistics';
import { CalendarDays, CheckCircle2, List, Plus, Search, Truck } from 'lucide-react';

type Row = Record<string, any>;

type Props = {
  mode: 'schedule' | 'dispatch' | 'tracking' | 'transport';
  records: Record<string, Row[]>;
  view: Record<string, Row[]>;
  businessId: unknown;
  locations: string[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  createdBy: string;
  save: (next: Record<string, Row[]>) => void;
  notify: (msg: string) => void;
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function LogisticsPage({
  mode,
  records,
  view,
  businessId,
  locations,
  canCreate,
  canEdit,
  createdBy,
  save,
  notify,
}: Props) {
  const [query, setQuery] = useState('');
  const [calendarView, setCalendarView] = useState(false);
  const [dispatchOrder, setDispatchOrder] = useState<Row | null>(null);
  const [trackingEdit, setTrackingEdit] = useState<Row | null>(null);
  const [transportForm, setTransportForm] = useState<Row | null>(null);
  const [scheduleForm, setScheduleForm] = useState<Row | null>(null);

  const [dispatchForm, setDispatchForm] = useState({
    date: todayIso(),
    window: '09:00–12:00',
    driver: '',
    vehicle: '',
    transporter: 'Own Fleet',
    freight: '0',
    deliveryAddress: '',
  });

  const [picks, setPicks] = useState<Record<string, string>>({});
  const [lineInputs, setLineInputs] = useState<Record<string, string>>({});
  const [returnStock, setReturnStock] = useState(true);
  const [creditNote, setCreditNote] = useState(true);
  const [deliveredInput, setDeliveredInput] = useState('');
  const [trackingStatus, setTrackingStatus] = useState('In Transit');

  const mine = (name: string) => (records[name] || []).filter((r) => r.businessId === businessId);
  const others = (name: string) => (records[name] || []).filter((r) => r.businessId !== businessId);

  const balances = withBalances(records, businessId);
  const customers = balances.filter(isCustomer);
  const transporters = mine('Business Partners').filter(
    (p) => isSupplier(p) || String(p.type || '').toLowerCase() === 'transporter',
  );
  const salesOrders = (view['Sales Orders'] || []).filter((o) => o.status !== 'Cancelled');
  const deliveries = view['Delivery Scheduling'] || [];
  const trackingRows = view['Dispatch Tracking'] || [];
  const transportRows = view.Transportation || [];
  const stock = mine('Inventory');

  // Group sales orders by order number for Dispatch Planning
  const orderMap = new Map<string, Row[]>();
  salesOrders.forEach((row) => {
    const id = String(row.order || row.orderId || row.id);
    orderMap.set(id, [...(orderMap.get(id) || []), row]);
  });

  const allTracking = mine('Dispatch Tracking');
  const groupedOrders = Array.from(orderMap.entries()).map(([orderNo, lines]) => {
    const first = lines[0];
    const total = lines.reduce((sum, l) => sum + (Number(l.total) || 0), 0);
    const partner = customers.find(
      (c) => String(c.id) === String(first.partnerId) || c.name === first.retailer,
    );
    const availableCredit = partner
      ? (Number(partner.creditLimit) || 0) - (Number(partner.receivable) || 0)
      : 0;
    const creditOk =
      !partner ||
      ['Architect', 'Broker'].includes(String(partner.type || '')) ||
      (Number(partner.creditLimit) || 0) === 0 ||
      availableCredit >= 0;

    // Stock is taken off at billing, so only the quantity left to send matters here
    const plan = linePlan(lines, allTracking, orderNo);
    const totalQty = plan.reduce((sum, p) => sum + p.ordered, 0);
    const dispatchedQty = plan.reduce((sum, p) => sum + p.dispatched, 0);
    return {
      orderNo, first, lines, total, totalQty, dispatchedQty,
      pendingQty: Math.round((totalQty - dispatchedQty) * 1000) / 1000,
      plan, unit: first.unit || 'Units', partner, availableCredit, creditOk,
      status: orderStatusFor(lines, allTracking, orderNo),
    };
  });

  const openDispatchModal = (orderGroup: (typeof groupedOrders)[number]) => {
    setDispatchOrder(orderGroup);
    setPicks(Object.fromEntries(orderGroup.plan.map((p: any) => [String(p.line.id), p.pending > 0 ? String(p.pending) : ''])));
    setDispatchForm({
      date: todayIso(),
      window: '09:00–12:00',
      driver: '',
      vehicle: '',
      transporter: transporters[0]?.name || 'Own Fleet',
      freight: '0',
      deliveryAddress: orderGroup.partner
        ? [orderGroup.partner.address, orderGroup.partner.city].filter(Boolean).join(', ')
        : '',
    });
  };

  const submitDispatch = (e: FormEvent) => {
    e.preventDefault();
    if (!dispatchOrder) return;
    if (!dispatchForm.driver.trim() || !dispatchForm.vehicle.trim()) {
      return notify('Driver name and vehicle number are required');
    }
    const done = createDispatch(records, dispatchOrder.orderNo, picks, dispatchForm, { businessId, createdBy });
    if ('error' in done) return notify(String(done.error));
    save(done.records);
    setDispatchOrder(null);
    notify(`Dispatch ${done.reference} & delivery ${done.delivery} scheduled`);
  };

  const saveTrackingUpdate = (e: FormEvent) => {
    e.preventDefault();
    if (!trackingEdit) return;
    const delivered = trackingEdit.lines ? lineInputs : deliveredInput;
    if (!trackingEdit.lines && !(Number(deliveredInput) >= 0)) return notify('Enter a valid delivered quantity');
    const done = updateDelivery(records, trackingEdit.id, delivered, trackingStatus, { returnStock, creditNote }, createdBy);
    if ('error' in done) return notify(String(done.error));
    save(done.records);
    setTrackingEdit(null);
    notify('Delivery updated');
  };

  const cancelTrip = (t: Row) => {
    if (!window.confirm(`Cancel dispatch ${t.reference}? The quantity goes back to pending on the invoice.`)) return;
    const done = cancelDispatch(records, t.id);
    if ('error' in done) return notify(String(done.error));
    save(done.records);
    notify('Dispatch cancelled');
  };

  const saveTransport = (e: FormEvent) => {
    e.preventDefault();
    if (!transportForm) return;
    if (!String(transportForm.vehicle || '').trim() || !String(transportForm.driver || '').trim()) {
      return notify('Vehicle number and driver name are required');
    }
    const id = transportForm.id ?? Date.now();
    const row: Row = {
      ...transportForm,
      id,
      businessId,
      location: transportForm.location || locations[0] || '',
      freight: Number(transportForm.freight) || 0,
      createdBy,
    };
    const next = transportForm.id
      ? (records.Transportation || []).map((r) => (r.id === id ? row : r))
      : [...(records.Transportation || []), row];
    save({ ...records, Transportation: next, Expenses: freightExpenses(records.Expenses || [], row) });
    setTransportForm(null);
    notify('Transport record saved');
  };

  const saveSchedule = (e: FormEvent) => {
    e.preventDefault();
    if (!scheduleForm) return;
    if (!String(scheduleForm.retailer || '').trim() || !scheduleForm.date) {
      return notify('Customer and delivery date are required');
    }
    const id = scheduleForm.id ?? Date.now();
    const row: Row = {
      ...scheduleForm,
      id,
      businessId,
      location: scheduleForm.location || locations[0] || '',
      delivery: scheduleForm.delivery || `DLV-${String(id).slice(-4)}`,
      assignedTo: scheduleForm.driver || scheduleForm.assignedTo || '',
      createdBy,
    };
    const next = scheduleForm.id
      ? (records['Delivery Scheduling'] || []).map((r) => (r.id === id ? row : r))
      : [...(records['Delivery Scheduling'] || []), row];
    save({ ...records, 'Delivery Scheduling': next });
    setScheduleForm(null);
    notify('Delivery schedule saved');
  };

  const q = query.toLowerCase();

  if (mode === 'dispatch') {
    const filteredOrders = groupedOrders.filter((g) =>
      `${g.orderNo} ${g.first.retailer} ${g.status}`.toLowerCase().includes(q),
    );
    return (
      <>
        <div className="page-heading">
          <div>
            <div className="eyebrow">LOGISTICS / DAILY DISPATCH PLANNING</div>
            <h1>Dispatch Planning</h1>
            <p>Validate stock &amp; retailer credit availability before assigning vehicle and driver.</p>
          </div>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <span>Ready to dispatch</span>
            <strong>{groupedOrders.filter((g) => g.pendingQty > 0).length}</strong>
            <small>Invoices with quantity left to send</small>
          </div>
          <div className="kpi-card">
            <span>Credit blocked</span>
            <strong>{groupedOrders.filter((g) => !g.creditOk).length}</strong>
            <small>Credit limit exceeded</small>
          </div>
          <div className="kpi-card">
            <span>Active dispatches</span>
            <strong>{trackingRows.filter((t) => !['Delivered', 'Cancelled'].includes(t.status)).length}</strong>
            <small>Currently in transit</small>
          </div>
        </div>

        <div className="panel data-panel" style={{ marginTop: 16 }}>
          <div className="table-toolbar">
            <div className="table-search">
              <Search size={16} />
              <input placeholder="Search order no, customer or status..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ORDER NO</th>
                  <th>CUSTOMER</th>
                  <th>ORDERED</th>
                  <th>DISPATCHED</th>
                  <th>PENDING</th>
                  <th>VALUE</th>
                  <th>LOCATION</th>
                  <th>CREDIT CHECK</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((g) => (
                  <tr key={g.orderNo}>
                    <td className="strong-cell">{g.orderNo}</td>
                    <td>{g.first.retailer || g.first.partnerName}</td>
                    <td>{g.totalQty} {g.unit}</td>
                    <td>{g.dispatchedQty}</td>
                    <td><strong>{g.pendingQty}</strong></td>
                    <td>{money(g.total)}</td>
                    <td>{g.first.location || '—'}</td>
                    <td>
                      <Status value={g.creditOk ? 'Ready' : 'Blocked'} />
                    </td>
                    <td>
                      <Status value={g.status} />
                    </td>
                    <td>
                      <div className="row-actions">
                        {canCreate &&
                          g.pendingQty > 0 && (
                            <button
                              type="button"
                              className="approve-action"
                              disabled={!g.creditOk}
                              title={!g.creditOk ? 'Customer credit limit exceeded' : 'Schedule dispatch'}
                              onClick={() => openDispatchModal(g)}
                            >
                              <Truck size={14} /> {g.dispatchedQty > 0 ? 'Dispatch remaining' : 'Schedule dispatch'}
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!filteredOrders.length && (
                  <tr>
                    <td colSpan={10} className="empty-table">
                      No active sales orders available for dispatch planning.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {dispatchOrder && (
          <div className="modal-backdrop fx" onClick={() => setDispatchOrder(null)}>
            <form className="fx-drawer" onClick={(e) => e.stopPropagation()} onSubmit={submitDispatch}>
              <div className="fx-head">
                <div>
                  <h2>Schedule Dispatch · {dispatchOrder.orderNo}</h2>
                  <p>{dispatchOrder.first.retailer} · {dispatchOrder.pendingQty} of {dispatchOrder.totalQty} {dispatchOrder.unit} left to send</p>
                </div>
                <button type="button" onClick={() => setDispatchOrder(null)}>Close</button>
              </div>
              <div className="table-wrap" style={{ margin: '0 0 12px' }}>
                <table>
                  <thead><tr><th>ITEM</th><th>ORDERED</th><th>SENT</th><th>PENDING</th><th>SEND NOW</th></tr></thead>
                  <tbody>
                    {dispatchOrder.plan.map((p: any) => (
                      <tr key={p.line.id}>
                        <td>{p.line.product}</td><td>{p.ordered}</td><td>{p.dispatched}</td><td>{p.pending}</td>
                        <td>
                          <input type="number" min="0" max={p.pending} step="any" disabled={p.pending <= 0} style={{ width: 90 }}
                            value={picks[String(p.line.id)] ?? ''} onChange={(e) => setPicks({ ...picks, [String(p.line.id)]: e.target.value })} />
                          {' '}{p.line.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="fx-grid">
                <label>
                  <span>Delivery date *</span>
                  <input type="date" required value={dispatchForm.date} onChange={(e) => setDispatchForm({ ...dispatchForm, date: e.target.value })} />
                </label>
                <label>
                  <span>Time window</span>
                  <select value={dispatchForm.window} onChange={(e) => setDispatchForm({ ...dispatchForm, window: e.target.value })}>
                    <option>09:00–12:00</option>
                    <option>12:00–15:00</option>
                    <option>15:00–18:00</option>
                    <option>18:00–21:00</option>
                  </select>
                </label>
                <label>
                  <span>Driver / staff name *</span>
                  <input required value={dispatchForm.driver} onChange={(e) => setDispatchForm({ ...dispatchForm, driver: e.target.value })} placeholder="e.g. Rashid Khan" />
                </label>
                <label>
                  <span>Vehicle number *</span>
                  <input required value={dispatchForm.vehicle} onChange={(e) => setDispatchForm({ ...dispatchForm, vehicle: e.target.value })} placeholder="e.g. MH 04 DK 4821" />
                </label>
                <label>
                  <span>Transporter</span>
                  <select value={dispatchForm.transporter} onChange={(e) => setDispatchForm({ ...dispatchForm, transporter: e.target.value })}>
                    <option value="Own Fleet">Own Fleet</option>
                    {transporters.map((t) => (
                      <option key={t.id} value={t.name}>{t.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Freight cost (₹)</span>
                  <input type="number" min="0" value={dispatchForm.freight} onChange={(e) => setDispatchForm({ ...dispatchForm, freight: e.target.value })} />
                </label>
                <label className="wide">
                  <span>Delivery address</span>
                  <input value={dispatchForm.deliveryAddress} onChange={(e) => setDispatchForm({ ...dispatchForm, deliveryAddress: e.target.value })} placeholder="Site / retailer delivery address" />
                </label>
              </div>
              <div className="fx-foot">
                <button type="button" className="secondary-btn" onClick={() => setDispatchOrder(null)}>Cancel</button>
                <button type="submit" className="primary-btn">Confirm dispatch</button>
              </div>
            </form>
          </div>
        )}
      </>
    );
  }

  if (mode === 'schedule') {
    const filtered = deliveries
      .filter((d) => `${d.delivery} ${d.order} ${d.retailer} ${d.driver} ${d.date}`.toLowerCase().includes(q))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const byDate = filtered.reduce<Record<string, Row[]>>((acc, item) => {
      const dateKey = String(item.date || 'Unscheduled');
      acc[dateKey] = [...(acc[dateKey] || []), item];
      return acc;
    }, {});

    return (
      <>
        <div className="page-heading">
          <div>
            <div className="eyebrow">LOGISTICS / DELIVERY SCHEDULING</div>
            <h1>Delivery Scheduling</h1>
            <p>Plan deliveries by date, time window, vehicle, and driver assignment.</p>
          </div>
          <div className="heading-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setCalendarView(!calendarView)}
            >
              {calendarView ? <List size={16} /> : <CalendarDays size={16} />}
              {calendarView ? 'Table view' : 'Calendar view'}
            </button>
            {canCreate && (
              <button
                type="button"
                className="primary-btn"
                onClick={() =>
                  setScheduleForm({
                    delivery: '',
                    order: '',
                    retailer: customers[0]?.name || '',
                    date: todayIso(),
                    window: '09:00–12:00',
                    driver: '',
                    vehicle: '',
                    location: locations[0] || '',
                    status: 'Scheduled',
                  })
                }
              >
                <Plus size={16} /> Schedule delivery
              </button>
            )}
          </div>
        </div>

        <div className="panel data-panel">
          <div className="table-toolbar">
            <div className="table-search">
              <Search size={16} />
              <input placeholder="Search delivery ID, customer, driver or date..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <span className="scope-badge">{filtered.length} deliveries</span>
          </div>

          {calendarView ? (
            <div style={{ display: 'grid', gap: 16 }}>
              {Object.entries(byDate).map(([dateKey, items]) => (
                <div key={dateKey} className="sa-card">
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <CalendarDays size={16} /> {dateKey} ({items.length})
                  </h3>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr><th>DELIVERY</th><th>WINDOW</th><th>CUSTOMER</th><th>DRIVER</th><th>VEHICLE</th><th>STATUS</th></tr>
                      </thead>
                      <tbody>
                        {items.map((d) => (
                          <tr key={d.id}>
                            <td className="strong-cell">{d.delivery}</td>
                            <td>{d.window || '—'}</td>
                            <td>{d.retailer}</td>
                            <td>{d.driver || '—'}</td>
                            <td>{d.vehicle || '—'}</td>
                            <td><Status value={d.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
              {!filtered.length && <p className="empty-table">No deliveries scheduled.</p>}
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>DELIVERY</th>
                    <th>ORDER</th>
                    <th>CUSTOMER</th>
                    <th>DATE &amp; WINDOW</th>
                    <th>DRIVER</th>
                    <th>VEHICLE</th>
                    <th>STATUS</th>
                    {canEdit && <th>ACTIONS</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => (
                    <tr key={d.id}>
                      <td className="strong-cell">{d.delivery}</td>
                      <td>{d.order || '—'}</td>
                      <td>{d.retailer}</td>
                      <td>{d.date} · {d.window || '—'}</td>
                      <td>{d.driver || '—'}</td>
                      <td>{d.vehicle || '—'}</td>
                      <td><Status value={d.status} /></td>
                      {canEdit && (
                        <td>
                          <div className="row-actions">
                            <button type="button" onClick={() => setScheduleForm({ ...d })}>Edit</button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                  {!filtered.length && (
                    <tr><td colSpan={canEdit ? 8 : 7} className="empty-table">No scheduled deliveries found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {scheduleForm && (
          <div className="modal-backdrop fx" onClick={() => setScheduleForm(null)}>
            <form className="fx-drawer" onClick={(e) => e.stopPropagation()} onSubmit={saveSchedule}>
              <div className="fx-head">
                <h2>{scheduleForm.id ? 'Edit delivery schedule' : 'New delivery schedule'}</h2>
                <button type="button" onClick={() => setScheduleForm(null)}>Close</button>
              </div>
              <div className="fx-grid">
                <label><span>Customer *</span>
                  <select required value={scheduleForm.retailer} onChange={(e) => setScheduleForm({ ...scheduleForm, retailer: e.target.value })}>
                    <option value="">Select customer</option>
                    {customers.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </label>
                <label><span>Order no.</span>
                  <input value={scheduleForm.order || ''} onChange={(e) => setScheduleForm({ ...scheduleForm, order: e.target.value })} />
                </label>
                <label><span>Date *</span>
                  <input type="date" required value={scheduleForm.date} onChange={(e) => setScheduleForm({ ...scheduleForm, date: e.target.value })} />
                </label>
                <label><span>Window</span>
                  <input value={scheduleForm.window || ''} onChange={(e) => setScheduleForm({ ...scheduleForm, window: e.target.value })} placeholder="09:00–12:00" />
                </label>
                <label><span>Driver</span>
                  <input value={scheduleForm.driver || ''} onChange={(e) => setScheduleForm({ ...scheduleForm, driver: e.target.value })} />
                </label>
                <label><span>Vehicle</span>
                  <input value={scheduleForm.vehicle || ''} onChange={(e) => setScheduleForm({ ...scheduleForm, vehicle: e.target.value })} />
                </label>
                <label><span>Location</span>
                  <select value={scheduleForm.location || ''} onChange={(e) => setScheduleForm({ ...scheduleForm, location: e.target.value })}>
                    {locations.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </label>
                <label><span>Status</span>
                  <select value={scheduleForm.status} onChange={(e) => setScheduleForm({ ...scheduleForm, status: e.target.value })}>
                    <option>Scheduled</option>
                    <option>In Transit</option>
                    <option>Delivered</option>
                    <option>Cancelled</option>
                  </select>
                </label>
              </div>
              <div className="fx-foot">
                <button type="button" className="secondary-btn" onClick={() => setScheduleForm(null)}>Cancel</button>
                <button type="submit" className="primary-btn">Save schedule</button>
              </div>
            </form>
          </div>
        )}
      </>
    );
  }

  if (mode === 'tracking') {
    const filtered = trackingRows.filter((t) =>
      `${t.reference} ${t.order} ${t.retailer} ${t.driver} ${t.status}`.toLowerCase().includes(q),
    );
    return (
      <>
        <div className="page-heading">
          <div>
            <div className="eyebrow">LOGISTICS / DISPATCH TRACKING</div>
            <h1>Dispatch Tracking</h1>
            <p>Track dispatched vs delivered quantities, short/excess deliveries, and completion status.</p>
          </div>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <span>Total dispatches</span>
            <strong>{filtered.length}</strong>
            <small>In assigned locations</small>
          </div>
          <div className="kpi-card">
            <span>Pending / In transit</span>
            <strong>{filtered.filter((t) => t.status !== 'Delivered').length}</strong>
            <small>Awaiting delivery confirmation</small>
          </div>
          <div className="kpi-card">
            <span>Short / Excess cases</span>
            <strong>{filtered.filter((t) => Number(t.short) !== 0).length}</strong>
            <small>Quantity variance flagged</small>
          </div>
        </div>

        <div className="panel data-panel" style={{ marginTop: 16 }}>
          <div className="table-toolbar">
            <div className="table-search">
              <Search size={16} />
              <input placeholder="Search dispatch ref, order, customer or driver..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>REF</th>
                  <th>ORDER</th>
                  <th>CUSTOMER</th>
                  <th>DISPATCHED</th>
                  <th>DELIVERED</th>
                  <th>SHORT / EXCESS</th>
                  <th>DRIVER</th>
                  <th>STATUS</th>
                  {canEdit && <th>ACTIONS</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const variance = Number(t.dispatched ?? t.ordered ?? 0) - Number(t.delivered ?? 0);
                  return (
                    <tr key={t.id}>
                      <td className="strong-cell">{t.reference}</td>
                      <td>{t.order}</td>
                      <td>{t.retailer}</td>
                      <td>{t.dispatched ?? t.ordered ?? 0}</td>
                      <td>{t.delivered ?? 0}</td>
                      <td style={{ color: variance !== 0 && t.status === 'Delivered' ? 'var(--color-danger)' : undefined }}>
                        {t.status === 'Delivered'
                          ? variance === 0
                            ? '0'
                            : variance > 0
                              ? `${variance} Short`
                              : `${Math.abs(variance)} Excess`
                          : t.short || 0}
                      </td>
                      <td>{t.driver || '—'}</td>
                      <td><Status value={t.status} /></td>
                      {canEdit && (
                        <td>
                          {['Delivered', 'Cancelled'].includes(t.status) && (t.lines || t.status === 'Cancelled') ? <span>{t.status === 'Delivered' ? 'Completed' : 'Cancelled'}</span> : <>
                          <button
                            type="button"
                            className="approve-action"
                            onClick={() => {
                              setTrackingEdit(t);
                              setDeliveredInput(String(t.delivered ?? t.dispatched ?? t.ordered ?? 0));
                              setLineInputs(Object.fromEntries((t.lines || []).map((l: Row) => [String(l.lineId), String(l.quantity)])));
                              setReturnStock(true);
                              setCreditNote(true);
                              setTrackingStatus('Delivered');
                            }}
                          >
                            <CheckCircle2 size={14} /> Update delivery
                          </button>
                          <button type="button" className="delete-action" onClick={() => cancelTrip(t)}>Cancel dispatch</button>
                          </>}
                        </td>
                      )}
                    </tr>
                  );
                })}
                {!filtered.length && (
                  <tr><td colSpan={canEdit ? 9 : 8} className="empty-table">No dispatch records found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {trackingEdit && (
          <div className="modal-backdrop fx" onClick={() => setTrackingEdit(null)}>
            <form className="fx-drawer sa-small" onClick={(e) => e.stopPropagation()} onSubmit={saveTrackingUpdate}>
              <div className="fx-head">
                <div>
                  <h2>Update Delivery · {trackingEdit.reference}</h2>
                  <p>{trackingEdit.retailer} · Dispatched: {trackingEdit.dispatched ?? trackingEdit.ordered}</p>
                </div>
                <button type="button" onClick={() => setTrackingEdit(null)}>Close</button>
              </div>
              <div className="fx-grid">
                {trackingEdit.lines ? (
                  <div className="wide table-wrap">
                    <table>
                      <thead><tr><th>ITEM</th><th>SENT</th><th>DELIVERED</th></tr></thead>
                      <tbody>
                        {trackingEdit.lines.map((l: Row) => (
                          <tr key={l.lineId}>
                            <td>{l.product}</td><td>{l.quantity} {l.unit}</td>
                            <td><input type="number" min="0" step="any" style={{ width: 90 }} value={lineInputs[String(l.lineId)] ?? ''} onChange={(e) => setLineInputs({ ...lineInputs, [String(l.lineId)]: e.target.value })} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <label className="wide">
                    <span>Delivered quantity *</span>
                    <input type="number" min="0" step="any" required value={deliveredInput} onChange={(e) => setDeliveredInput(e.target.value)} />
                  </label>
                )}
                <label className="wide">
                  <span>Delivery status</span>
                  <select value={trackingStatus} onChange={(e) => setTrackingStatus(e.target.value)}>
                    <option value="Pending">Pending</option>
                    <option value="In Transit">In Transit</option>
                    <option value="Delivered">Delivered</option>
                  </select>
                </label>
                {trackingEdit.lines && trackingStatus === 'Delivered' && trackingEdit.lines.some((l: Row) => Number(l.quantity) - (Number(lineInputs[String(l.lineId)]) || 0) > 0) && (
                  <div className="wide" style={{ fontSize: 13 }}>
                    <p><b>Short delivery:</b> choose what to do with the missing quantity.</p>
                    <label><input type="checkbox" checked={returnStock} onChange={(e) => setReturnStock(e.target.checked)} /> Return short quantity to stock</label><br />
                    <label><input type="checkbox" checked={creditNote} onChange={(e) => setCreditNote(e.target.checked)} /> Reduce the customer's bill (credit note: {money(trackingEdit.lines.reduce((n: number, l: Row) => n + Math.max(0, Number(l.quantity) - (Number(lineInputs[String(l.lineId)]) || 0)) * (Number(l.rate) || 0), 0))})</label>
                  </div>
                )}
                <p className="wide" style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                  Calculated variance:{' '}
                  <b>
                    {(() => {
                      const sent = Number(trackingEdit.dispatched ?? trackingEdit.ordered) || 0;
                       const got = trackingEdit.lines ? Object.values(lineInputs).reduce((n, v) => n + (Number(v) || 0), 0) : Number(deliveredInput) || 0;
                       const diff = Math.round((sent - got) * 1000) / 1000;
                      if (diff === 0) return 'Exact delivery (0 short/excess)';
                      return diff > 0 ? `${diff} Short` : `${Math.abs(diff)} Excess`;
                    })()}
                  </b>
                </p>
              </div>
              <div className="fx-foot">
                <button type="button" className="secondary-btn" onClick={() => setTrackingEdit(null)}>Cancel</button>
                <button type="submit" className="primary-btn">Save update</button>
              </div>
            </form>
          </div>
        )}
      </>
    );
  }

  // Transportation mode
  const filteredTransport = transportRows.filter((t) =>
    `${t.vehicle} ${t.transporter} ${t.delivery} ${t.driver}`.toLowerCase().includes(q),
  );
  const totalFreight = filteredTransport.filter((r) => r.status !== 'Cancelled').reduce((sum, r) => sum + (Number(r.freight) || 0), 0);

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">LOGISTICS / TRANSPORTATION MANAGEMENT</div>
          <h1>Transportation</h1>
          <p>Assign vehicles, track transporter trips, and monitor freight costs.</p>
        </div>
        {canCreate && (
          <button
            type="button"
            className="primary-btn"
            onClick={() =>
              setTransportForm({
                vehicle: '',
                transporter: transporters[0]?.name || 'Own Fleet',
                delivery: deliveries[0]?.delivery || '',
                driver: '',
                date: todayIso(),
                freight: '',
                location: locations[0] || '',
                status: 'Assigned',
              })
            }
          >
            <Plus size={16} /> Assign vehicle
          </button>
        )}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Total trips</span>
          <strong>{filteredTransport.length}</strong>
          <small>Vehicle assignments</small>
        </div>
        <div className="kpi-card">
          <span>In transit</span>
          <strong>{filteredTransport.filter((t) => t.status === 'In Transit').length}</strong>
          <small>Active vehicles</small>
        </div>
        <div className="kpi-card">
          <span>Total freight cost</span>
          <strong>{money(totalFreight)}</strong>
          <small>Recorded transport charges</small>
        </div>
      </div>

      <div className="panel data-panel" style={{ marginTop: 16 }}>
        <div className="table-toolbar">
          <div className="table-search">
            <Search size={16} />
            <input placeholder="Search vehicle, transporter, delivery or driver..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>VEHICLE</th>
                <th>TRANSPORTER</th>
                <th>DELIVERY</th>
                <th>DRIVER</th>
                <th>DATE</th>
                <th>FREIGHT</th>
                <th>STATUS</th>
                {canEdit && <th>ACTIONS</th>}
              </tr>
            </thead>
            <tbody>
              {filteredTransport.map((t) => (
                <tr key={t.id}>
                  <td className="strong-cell">{t.vehicle}</td>
                  <td>{t.transporter}</td>
                  <td>{t.delivery || '—'}</td>
                  <td>{t.driver}</td>
                  <td>{t.date || '—'}</td>
                  <td>{money(t.freight)}</td>
                  <td><Status value={t.status} /></td>
                  {canEdit && (
                    <td>
                      <button type="button" onClick={() => setTransportForm({ ...t })}>Edit</button>
                    </td>
                  )}
                </tr>
              ))}
              {!filteredTransport.length && (
                <tr><td colSpan={canEdit ? 8 : 7} className="empty-table">No transportation records yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {transportForm && (
        <div className="modal-backdrop fx" onClick={() => setTransportForm(null)}>
          <form className="fx-drawer" onClick={(e) => e.stopPropagation()} onSubmit={saveTransport}>
            <div className="fx-head">
              <h2>{transportForm.id ? 'Edit transport entry' : 'Assign vehicle'}</h2>
              <button type="button" onClick={() => setTransportForm(null)}>Close</button>
            </div>
            <div className="fx-grid">
              <label><span>Vehicle number *</span>
                <input required value={transportForm.vehicle} onChange={(e) => setTransportForm({ ...transportForm, vehicle: e.target.value.toUpperCase() })} />
              </label>
              <label><span>Transporter</span>
                <select value={transportForm.transporter} onChange={(e) => setTransportForm({ ...transportForm, transporter: e.target.value })}>
                  <option value="Own Fleet">Own Fleet</option>
                  {transporters.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
                </select>
              </label>
              <label><span>Delivery ref</span>
                <input value={transportForm.delivery || ''} onChange={(e) => setTransportForm({ ...transportForm, delivery: e.target.value })} />
              </label>
              <label><span>Driver *</span>
                <input required value={transportForm.driver} onChange={(e) => setTransportForm({ ...transportForm, driver: e.target.value })} />
              </label>
              <label><span>Date</span>
                <input type="date" value={transportForm.date || ''} onChange={(e) => setTransportForm({ ...transportForm, date: e.target.value })} />
              </label>
              <label><span>Freight cost (₹)</span>
                <input type="number" min="0" value={transportForm.freight} onChange={(e) => setTransportForm({ ...transportForm, freight: e.target.value })} />
              </label>
              <label><span>Location</span>
                <select value={transportForm.location || ''} onChange={(e) => setTransportForm({ ...transportForm, location: e.target.value })}>
                  {locations.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </label>
              <label><span>Status</span>
                <select value={transportForm.status} onChange={(e) => setTransportForm({ ...transportForm, status: e.target.value })}>
                  <option>Assigned</option>
                  <option>In Transit</option>
                  <option>Completed</option>
                </select>
              </label>
            </div>
            <div className="fx-foot">
              <button type="button" className="secondary-btn" onClick={() => setTransportForm(null)}>Cancel</button>
              <button type="submit" className="primary-btn">Save transport</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}