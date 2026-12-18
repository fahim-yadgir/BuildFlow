import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { withBalances } from '../../services/ledger';
import { isCustomer } from '../../services/parties';
import { money } from '../../lib/schema';
import { AlertTriangle, CheckCircle2, Search, Wallet } from 'lucide-react';

type Row = Record<string, any>;

export default function CreditPage({
  records,
  businessId,
  canEdit,
  canPay,
  save,
  notify,
}: {
  records: Record<string, Row[]>;
  businessId: unknown;
  canEdit: boolean;
  canPay: boolean;
  save: (next: Record<string, Row[]>) => void;
  notify: (msg: string) => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'due' | 'exceeded'>('all');
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [limitInput, setLimitInput] = useState('');

  const customers = withBalances(records, businessId).filter(
    (party) => isCustomer(party) && party.status !== 'Inactive',
  );

  const enriched: Row[] = customers.map((customer): Row => {
    const limit = Number(customer.creditLimit) || 0;
    const outstanding = Number(customer.receivable) || 0;
    const available = limit - outstanding;
    const ratio = limit > 0 ? Math.round((outstanding / limit) * 100) : outstanding > 0 ? 100 : 0;
    const state =
      limit > 0 && outstanding > limit
        ? 'Exceeded'
        : limit > 0 && ratio >= 80
          ? 'Near Limit'
          : 'Healthy';
    return { ...customer, limit, outstanding, available, ratio, state };
  });

  const filtered = enriched.filter((c) => {
    const matchesQuery = `${c.name} ${c.type} ${c.city} ${c.phone}`
      .toLowerCase()
      .includes(query.toLowerCase());
    if (!matchesQuery) return false;
    if (filter === 'due') return c.outstanding > 0;
    if (filter === 'exceeded') return c.state === 'Exceeded' || c.state === 'Near Limit';
    return true;
  });

  const totalLimit = enriched.reduce((sum, c) => sum + c.limit, 0);
  const totalOutstanding = enriched.reduce((sum, c) => sum + Math.max(0, c.outstanding), 0);
  const overLimitCount = enriched.filter((c) => c.state === 'Exceeded').length;

  const saveLimit = (id: string | number) => {
    const nextLimit = Number(limitInput);
    if (!Number.isFinite(nextLimit) || nextLimit < 0) {
      return notify('Enter a valid non-negative credit limit');
    }
    const nextPartners = (records['Business Partners'] || []).map((partner) =>
      String(partner.id) === String(id) ? { ...partner, creditLimit: nextLimit } : partner,
    );
    save({ ...records, 'Business Partners': nextPartners });
    setEditingId(null);
    setLimitInput('');
    notify('Customer credit limit updated');
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ACCOUNTS / RETAILER CREDIT CONTROL</div>
          <h1>Credit Management</h1>
          <p>Monitor live customer outstanding balances, credit limits, and dispatch eligibility.</p>
        </div>
        {canPay && (
          <button type="button" className="primary-btn" onClick={() => navigate('/payments')}>
            <Wallet size={16} /> Record payment
          </button>
        )}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Total credit limit</span>
          <strong>{money(totalLimit)}</strong>
          <small>Across {enriched.length} customers</small>
        </div>
        <div className="kpi-card">
          <span>Total receivable</span>
          <strong>{money(totalOutstanding)}</strong>
          <small>Live ledger outstanding</small>
        </div>
        <div className="kpi-card">
          <span>Available credit pool</span>
          <strong>{money(Math.max(0, totalLimit - totalOutstanding))}</strong>
          <small>Remaining credit capacity</small>
        </div>
        <div className="kpi-card">
          <span>Limit exceeded</span>
          <strong>{overLimitCount}</strong>
          <small>{overLimitCount ? 'Blocked from credit dispatch' : 'All accounts within limit'}</small>
        </div>
      </div>

      <div className="panel data-panel" style={{ marginTop: 16 }}>
        <div className="table-toolbar">
          <div className="table-search">
            <Search size={16} />
            <input
              placeholder="Search retailer, contractor, city or phone..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="row-actions">
            {([
              ['all', 'All customers'],
              ['due', 'With balance due'],
              ['exceeded', 'Near / Over limit'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={filter === key ? 'primary-btn' : 'secondary-btn compact'}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>CUSTOMER</th>
                <th>CATEGORY</th>
                <th>CREDIT LIMIT</th>
                <th>OUTSTANDING</th>
                <th>AVAILABLE</th>
                <th>UTILIZATION</th>
                <th>STATUS</th>
                {canEdit && <th>ACTIONS</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {c.city || '—'} {c.phone ? `· ${c.phone}` : ''}
                    </div>
                  </td>
                  <td>{c.type || 'Retailer'}</td>
                  <td>
                    {editingId === c.id ? (
                      <div className="row-actions">
                        <input
                          type="number"
                          min="0"
                          style={{ width: 110 }}
                          value={limitInput}
                          onChange={(e) => setLimitInput(e.target.value)}
                        />
                        <button type="button" onClick={() => saveLimit(c.id)}>Save</button>
                        <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                      </div>
                    ) : (
                      money(c.limit)
                    )}
                  </td>
                  <td>{money(c.outstanding)}</td>
                  <td style={{ color: c.available < 0 ? 'var(--color-danger)' : undefined }}>
                    {money(c.available)}
                  </td>
                  <td>{c.limit > 0 ? `${c.ratio}%` : 'No limit'}</td>
                  <td>
                    <span
                      className={`status ${
                        c.state === 'Exceeded'
                          ? 'danger'
                          : c.state === 'Near Limit'
                            ? 'warning'
                            : 'success'
                      }`}
                    >
                      {c.state === 'Exceeded' ? (
                        <AlertTriangle size={12} style={{ marginRight: 4 }} />
                      ) : (
                        <CheckCircle2 size={12} style={{ marginRight: 4 }} />
                      )}
                      {c.state}
                    </span>
                  </td>
                  {canEdit && (
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(c.id);
                            setLimitInput(String(c.limit));
                          }}
                        >
                          Edit limit
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="empty-table">
                    No matching customer credit accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
