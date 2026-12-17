import { type Row, money } from '../../lib/schema';
import { Download } from 'lucide-react';
import { type RoleName, canPerformAction } from '../../rbac/rbac';

export default function ReportPage({
  records,
  title,
  role,
  notify,
}: {
  records: Record<string, Row[]>;
  title: string;
  role: RoleName;
  notify: (s: string) => void;
}) {
  const canExport = canPerformAction(role, 'export', title);
  const total = (records.Expenses || []).reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const sales = (records['Sales Orders'] || []).reduce(
    (a, r) => a + (Number(r.total) || 0),
    0
  );

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">REPORTS / ANALYTICS</div>
          <h1>{title}</h1>
          <p>Operational insights based on shared demo records.</p>
        </div>
        {canExport && (
          <button
            type="button"
            className="primary-btn"
            onClick={() => notify('Report export prepared for API integration')}
          >
            <Download size={16} /> Export report
          </button>
        )}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Sales value</span>
          <strong>{money(sales)}</strong>
          <small>From sales orders</small>
        </div>
        <div className="kpi-card">
          <span>Operational expenses</span>
          <strong>{money(total)}</strong>
          <small>Recorded expenses</small>
        </div>
        <div className="kpi-card">
          <span>Inventory records</span>
          <strong>{(records.Inventory || []).length}</strong>
          <small>Tracked stock lines</small>
        </div>
        <div className="kpi-card">
          <span>Transport records</span>
          <strong>{(records.Transportation || []).length}</strong>
          <small>Vehicle assignments</small>
        </div>
      </div>

      <div className="panel report-panel">
        <div className="panel-head">
          <div>
            <h3>Report data overview</h3>
            <p>Use the module pages to edit underlying demo records.</p>
          </div>
        </div>
        <div className="report-links">
          {[
            ['Inventory', '/inventory'],
            ['Sales Orders', '/sales'],
            ['Credit Management', '/credit'],
            ['Dispatch Tracking', '/tracking'],
            ['Expenses', '/expenses'],
            ['Transportation', '/transport'],
          ].map(([name]) => (
            <div key={name}>
              <span>{name}</span>
              <b>{(records[name] || []).length} records</b>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

