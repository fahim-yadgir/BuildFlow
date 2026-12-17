import { type Row, money, scopeRowsForRole } from '../../lib/schema';
import Status from '../../components/Status';
import { Truck, ShoppingCart, Boxes, ChevronDown, Plus, Download, TrendingUp, Clock3, CheckCircle2, AlertTriangle, type LucideIcon } from 'lucide-react';
import { type RoleName, getRolePolicy, canAccessRoute, canPerformAction } from '../../rbac/rbac';
import { initialActivities } from '../../data/mockData';

export default function Dashboard({
  records,
  navigate,
  role,
}: {
  records: Record<string, Row[]>;
  navigate: (p: string) => void;
  role: RoleName;
}) {
  const policy = getRolePolicy(role);
  const isExecutiveOrAdmin = role === 'Administrator' || role === 'Owner / Management';

  const scopedSales = scopeRowsForRole(records['Sales Orders'] || [], role);
  const scopedPurchases = scopeRowsForRole(records.Procurement || [], role);
  const scopedDeliveries = scopeRowsForRole(records['Dispatch Tracking'] || [], role);
  const expenses = records.Expenses || [];
  const stock = records.Inventory || [];

  const ownSalesTotal = scopedSales.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
  const allSalesTotal = (records['Sales Orders'] || []).reduce(
    (sum, r) => sum + (Number(r.total) || 0),
    0
  );
  const totalPurchase = scopedPurchases.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  const visibleActivities =
    policy.dashboard.employeeActivities === 'all'
      ? initialActivities
      : initialActivities.filter(
          (a) => a.actorEmail === policy.email || a.actorRole === role
        );

  const kpis: Array<[string, string, string, string, LucideIcon]> = [];

  if (policy.dashboard.totalSales === 'all') {
    kpis.push(['Total sales', money(allSalesTotal), '12.8%', 'up', TrendingUp]);
  } else if (policy.dashboard.totalSales === 'own') {
    kpis.push(['My sales', money(ownSalesTotal), 'Personal scope', 'up', TrendingUp]);
  }

  if (policy.dashboard.totalPurchases) {
    kpis.push([
      policy.dataScope === 'all' ? 'Total purchases' : 'My purchases',
      money(totalPurchase),
      '8.2%',
      'up',
      ShoppingCart,
    ]);
  }

  if (policy.dashboard.completeInventory) {
    kpis.push(['Stock lines', String(stock.length), 'Across categories', 'neutral', Boxes]);
  }

  if (policy.dashboard.deliveryTracking === 'all') {
    kpis.push([
      'Pending deliveries',
      String((records['Dispatch Tracking'] || []).filter((d) => d.status !== 'Delivered').length),
      'Needs attention',
      'warn',
      Truck,
    ]);
  } else if (
    policy.dashboard.deliveryTracking === 'assigned' ||
    policy.dashboard.deliveryTracking === 'relevant'
  ) {
    kpis.push([
      'My deliveries',
      String(scopedDeliveries.filter((d) => d.status !== 'Delivered').length),
      policy.dashboard.deliveryTracking === 'assigned' ? 'Assigned to you' : 'Relevant scope',
      'warn',
      Truck,
    ]);
  }

  const showSalesTable =
    policy.dashboard.assignedOrders === 'all' || policy.dashboard.assignedOrders === 'own';

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OVERVIEW / {role.toUpperCase()}</div>
          <h1>
            Good morning, {policy.employeeName.split(' ')[0]} <span>✦</span>
          </h1>
          <p>
            {policy.department} · Data scope: <b>{policy.dataScope}</b>
          </p>
        </div>
        <div className="heading-actions">
          {canAccessRoute(role, '/reports/management') && policy.dashboard.financialReports && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate('/reports/management')}
            >
              <Download size={16} /> Reports
            </button>
          )}
          {canAccessRoute(role, '/sales') && canPerformAction(role, 'create') && (
            <button
              type="button"
              className="primary-btn"
              onClick={() => navigate('/sales')}
            >
              <Plus size={17} /> New sales order
            </button>
          )}
        </div>
      </div>

      {kpis.length > 0 && (
        <div className="kpi-grid">
          {kpis.map(([label, value, delta, kind, Icon]) => (
            <div className="kpi-card" key={label}>
              <div className="kpi-top">
                <span>{label}</span>
                <div className="kpi-icon">
                  <Icon size={18} />
                </div>
              </div>
              <strong>{value}</strong>
              <div className={`kpi-delta ${kind}`}>
                <TrendingUp size={13} />
                {delta}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="dashboard-grid">
        {isExecutiveOrAdmin && (
          <div className="panel chart-panel">
            <div className="panel-head">
              <div>
                <h3>Business performance</h3>
                <p>Monthly sales overview · AED</p>
              </div>
              <span className="select-pill">
                Last 6 months <ChevronDown size={13} />
              </span>
            </div>
            <div className="chart-area">
              <div className="chart-y">
                <span>80k</span>
                <span>60k</span>
                <span>40k</span>
                <span>20k</span>
                <span>0</span>
              </div>
              <div className="chart-bars">
                {[
                  ['Jul', 48],
                  ['Aug', 62],
                  ['Sep', 53],
                  ['Oct', 76],
                  ['Nov', 65],
                  ['Dec', 88],
                ].map(([m, v]) => (
                  <div className="bar-col" key={String(m)}>
                    <div className="bar-value">{v}k</div>
                    <div className="bar" style={{ height: `${v}%` }} />
                    <small>{m}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="panel">
          <div className="panel-head">
            <div>
              <h3>
                {policy.dashboard.completeInventory ? 'Inventory snapshot' : 'Employee activities'}
              </h3>
              <p>
                {policy.dashboard.completeInventory
                  ? 'Current stock by category'
                  : policy.dashboard.employeeActivities === 'all'
                  ? 'All logged employee activities'
                  : `Activities for ${policy.employeeName}`}
              </p>
            </div>
            {policy.dashboard.completeInventory && canAccessRoute(role, '/inventory') && (
              <button
                type="button"
                className="text-btn"
                onClick={() => navigate('/inventory')}
              >
                View all
              </button>
            )}
          </div>

          {policy.dashboard.completeInventory ? (
            <div className="stock-list">
              {stock.map((s, i) => (
                <div className="stock-row" key={s.id}>
                  <div className={`stock-dot dot-${i % 3}`} />
                  <div className="stock-info">
                    <b>{s.category}</b>
                    <small>{s.product}</small>
                  </div>
                  <div className="stock-value">
                    <b>{(Number(s.quantity) || 0).toLocaleString()}</b>
                    <small>{s.unit}</small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="activity-list">
              {visibleActivities.map((act) => (
                <div className="activity-item" key={act.id}>
                  <div className="activity-main">
                    <b>{act.action}</b>
                    <small>
                      {act.actorName} · {act.module}
                    </small>
                  </div>
                  <div className="activity-meta">
                    <span>{act.actorRole}</span>
                    <small>{act.time}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showSalesTable && (
        <div className="dashboard-grid lower-grid">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>{policy.dataScope === 'all' ? 'Recent sales orders' : 'My sales orders'}</h3>
                <p>
                  {policy.dataScope === 'all'
                    ? 'Latest retailer transactions'
                    : `Orders scoped to ${policy.employeeName}`}
                </p>
              </div>
              {canAccessRoute(role, '/sales') && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => navigate('/sales')}
                >
                  View orders
                </button>
              )}
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ORDER</th>
                    <th>RETAILER</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedSales.map((s) => (
                    <tr key={s.id}>
                      <td className="strong-cell">{s.order}</td>
                      <td>{s.retailer}</td>
                      <td>{money(s.total)}</td>
                      <td>
                        <Status value={s.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {isExecutiveOrAdmin && (
            <div className="panel alert-panel">
              <div className="panel-head">
                <div>
                  <h3>Operational alerts</h3>
                  <p>Items requiring attention</p>
                </div>
                <span className="alert-count">2</span>
              </div>
              <div className="alert-item">
                <div className="alert-icon warning">
                  <AlertTriangle size={17} />
                </div>
                <div>
                  <b>Low stock detected</b>
                  <small>Wall Putty 20kg · 180 bags remaining</small>
                </div>
              </div>
              <div className="alert-item">
                <div className="alert-icon info">
                  <Clock3 size={17} />
                </div>
                <div>
                  <b>Delivery in progress</b>
                  <small>DSP-0521 · 20 bags short recorded</small>
                </div>
              </div>
              <div className="alert-item">
                <div className="alert-icon success">
                  <CheckCircle2 size={17} />
                </div>
                <div>
                  <b>Expenses updated</b>
                  <small>{expenses.length} expense records available</small>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

