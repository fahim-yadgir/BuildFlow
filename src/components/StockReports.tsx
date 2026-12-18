import { useState } from 'react';
import { buildLedger } from '../services/stockLedger';

type Row = Record<string, any>;

export function StockLedger({ records, businessId, items, locations }: { records: Record<string, Row[]>; businessId: unknown; items: Row[]; locations: string[] }) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const item = items.find((i) => i.name === name);
  const lines = name ? buildLedger(records, businessId, name, location) : [];
  return (
    <div className="panel" style={{ padding: 16 }}>
      <h3>Stock ledger</h3>
      <div className="row-actions" style={{ marginBottom: 12 }}>
        <select value={name} onChange={(e) => setName(e.target.value)}>
          <option value="">Select item</option>
          {items.map((i) => <option key={i.id} value={i.name}>{i.name}</option>)}
        </select>
        <select value={location} onChange={(e) => setLocation(e.target.value)}>
          <option value="">All locations</option>
          {locations.map((l) => <option key={l}>{l}</option>)}
        </select>
      </div>
      {name && (
        <div className="table-wrap"><table>
          <thead><tr><th>Date</th><th>Type</th><th>Reference</th><th>Party</th><th>Location</th><th>In</th><th>Out</th><th>Balance {item?.unit ? `(${item.unit})` : ''}</th></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}><td>{l.date || '—'}</td><td>{l.type}</td><td>{l.ref}</td><td>{l.party}</td><td>{l.location}</td><td>{l.qtyIn || ''}</td><td>{l.qtyOut || ''}</td><td><strong>{l.balance}</strong></td></tr>
            ))}
            {!lines.length && <tr><td colSpan={8} className="empty-table">No movement yet.</td></tr>}
          </tbody>
        </table></div>
      )}
    </div>
  );
}

// Steel stock by diameter, with the brand split
export function SteelByDiameter({ items, stock }: { items: Row[]; stock: Row[] }) {
  const steel = items.filter((i) => String(i.category).toLowerCase() === 'steel' || i.diameter);
  const rows = steel.map((i) => ({
    diameter: String(i.diameter || '—'), brand: String(i.brand || '—'), name: String(i.name), unit: String(i.unit || ''),
    qty: stock.filter((s) => String(s.product).toLowerCase() === String(i.name).toLowerCase()).reduce((n, s) => n + (Number(s.quantity) || 0), 0),
  })).sort((a, b) => (parseFloat(a.diameter) || 0) - (parseFloat(b.diameter) || 0) || a.brand.localeCompare(b.brand));
  const totals = rows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.diameter]: (m[r.diameter] || 0) + r.qty }), {});
  return (
    <div className="panel" style={{ padding: 16 }}>
      <h3>Steel stock by diameter</h3>
      <div className="table-wrap"><table>
        <thead><tr><th>Diameter</th><th>Brand</th><th>Item</th><th>Stock</th></tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r.name}><td>{r.diameter === '—' ? r.diameter : `${r.diameter} mm`}</td><td>{r.brand}</td><td>{r.name}</td><td>{r.qty} {r.unit}</td></tr>)}
          {Object.entries(totals).map(([d, q]) => <tr key={`t${d}`}><td colSpan={3}><strong>Total {d === '—' ? 'without diameter' : `${d} mm`}</strong></td><td><strong>{q}</strong></td></tr>)}
          {!rows.length && <tr><td colSpan={4} className="empty-table">No steel items yet. Add the diameter on the item to track it here.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
