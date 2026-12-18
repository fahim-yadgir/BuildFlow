import { type Row, money, scopeRowsForRole } from '../../lib/schema';
import Status from '../../components/Status';
import {
  Truck,
  ShoppingCart,
  Boxes,
  Plus,
  Download,
  TrendingUp,
  Receipt,
  type LucideIcon,
} from 'lucide-react';
import { type RoleName, getRolePolicy, canAccessRoute, canPerformAction, isOwnerRole } from '../../rbac/rbac';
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
  const owner = isOwnerRole(role);

  const scopedSales = scopeRowsForRole(records['Sales Orders'] || [], role);
  const scopedPurchases = scopeRowsForRole(records.Procurement || [], role);
  const scopedDeliveries = scopeRowsForRole(records['Dispatch Tracking'] || [], role);
  const expenses = records.Expenses || [];
  const stock = records.Inventory || [];

  const salesTotal = scopedSales
    .filter((s) => s.status !== 'Cancelled')
    .reduce((sum, r) => sum + (Number(r.total) || 0), 0);
  const totalPurchase = scopedPurchases
    .filter((p) => p.status !== 'Cancelled')
    .reduce((sum, r) => sum + (Number(r.total) || Number(r.amount) || 0), 0);
  const totalExpenses = expenses.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  const liveActivities = records['Activity Log'] || [];
  const visibleActivities = (liveActivities.length ? liveActivities : initialActivities).filter(
    (a) => owner || a.actorEmail === policy.email || a.actorName === policy.employeeName,
  );

  const kpis: Array<[string, string, string, string, LucideIcon]> = [];

  if (canPerformAction(role, 'view', 'Sales Orders')) {
    kpis.push([
      policy.dataScope === 'own' ? 'My sales' : 'Sales value',
      money(salesTotal),
      `${scopedSales.length} order lines`,
      'up',
      TrendingUp,
    ]);
  }

  if (canPerformAction(role, 'view', 'Procurement')) {
    kpis.push([
      'Purchases',
      money(totalPurchase),
      `${scopedPurchases.length} entries`,
      'up',
      ShoppingCart,
    ]);
  }

  if (canPerformAction(role, 'view', 'Products') || canPerformAction(role, 'view', 'Inventory')) {
    kpis.push(['Stock lines', String(stock.length), 'Assigned locations', 'neutral', Boxes]);
  }

  if (canPerformAction(role, 'view', 'Dispatch Tracking') || canPerformAction(role, 'view', 'Delivery Scheduling')) {
    kpis.push([
      'Pending deliveries',
      String(scopedDeliveries.filter((d) => d.status !== 'Delivered').length),
      'Active dispatches',
      'warn',
      Truck,
    ]);
  }

  if (canPerformAction(role, 'view', 'Expenses')) {
    kpis.push(['Expenses', money(totalExpenses), `${expenses.length} entries`, 'neutral', Receipt]);
  }

  const showSalesTable = canPerformAction(role, 'view', 'Sales Orders');
  const showInventorySnapshot =
    canPerformAction(role, 'view', 'Products') || canPerformAction(role, 'view', 'Inventory');

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OVERVIEW / {role.toUpperCase()}</div>
          <h1>
            Welcome, {policy.employeeName.split(' ')[0]} <span>✦</span>
          </h1>
          <p>
            {policy.department} · Scope: <b>{policy.dataScope}</b>
          </p>
        </div>
        <div className="heading-actions">
          {canAccessRoute(role, '/reports') && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate('/reports')}
            >
              <Download size={16} /> Reports
            </button>
          )}
          {canAccessRoute(role, '/sales') && canPerformAction(role, 'create', 'Sales Orders') && (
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
        <div className="panel">
          <div className="panel-head">
            <div>
              <h3>{showInventorySnapshot ? 'Inventory snapshot' : 'Recent activity'}</h3>
              <p>
                {showInventorySnapshot
                  ? 'Current stock in your assigned locations'
                  : `Activities for ${policy.employeeName}`}
              </p>
            </div>
            {showInventorySnapshot && canAccessRoute(role, '/products') && (
              <button
                type="button"
                className="text-btn"
                onClick={() => navigate('/products')}
              >
                View all
              </button>
            )}
          </div>

          {showInventorySnapshot ? (
            <div className="stock-list">
              {stock.slice(0, 6).map((s, i) => (
                <div className="stock-row" key={s.id}>
                  <div className={`stock-dot dot-${i % 3}`} />
                  <div className="stock-info">
                    <b>{s.category || 'Item'}</b>
                    <small>{s.product} · {s.location}</small>
                  </div>
                  <div className="stock-value">
                    <b>{(Number(s.quantity) || 0).toLocaleString()}</b>
                    <small>{s.unit}</small>
                  </div>
                </div>
              ))}
              {stock.length === 0 && <p>No stock recorded in assigned locations.</p>}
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
              {visibleActivities.length === 0 && <p>No recent activity recorded yet.</p>}
            </div>
          )}
        </div>

        {showSalesTable && (
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>{policy.dataScope === 'own' ? 'My sales orders' : 'Recent sales orders'}</h3>
                <p>Latest invoices within your access</p>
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
                    <th>CUSTOMER</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedSales.slice(0, 6).map((s) => (
                    <tr key={s.id}>
                      <td className="strong-cell">{s.order}</td>
                      <td>{s.retailer}</td>
                      <td>{money(s.total)}</td>
                      <td>
                        <Status value={s.status} />
                      </td>
                    </tr>
                  ))}
                  {scopedSales.length === 0 && (
                    <tr><td colSpan={4} className="empty-table">No sales orders in scope.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}