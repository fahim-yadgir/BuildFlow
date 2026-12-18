import { useState, type FormEvent } from 'react';
import { setStock } from '../services/items';
import { StockLedger, SteelByDiameter } from './StockReports';
import { money } from '../lib/schema';

type Row = Record<string, any>;

type Props = {
  records: Record<string, Row[]>;
  items: Row[];
  stock: Row[];
  adjustments: Row[];
  scrap: Row[];
  locations: string[];
  businessId: unknown;
  canEditStock: boolean;
  createdBy: string;
  onAdjustStock: (nextInventory: Row[], entry: Row) => void;
  onAddScrap: (entry: Row) => void;
  notify: (msg: string) => void;
};

export default function InventoryTools({
  items,
  stock,
  records,
  adjustments,
  scrap,
  locations,
  businessId,
  canEditStock,
  createdBy,
  onAdjustStock,
  onAddScrap,
  notify,
}: Props) {
  const [panel, setPanel] = useState<'none' | 'adjust' | 'convert' | 'scrap' | 'ledger' | 'steel'>('none');

  // Stock adjustment / opening stock
  const [adjItemId, setAdjItemId] = useState('');
  const [adjLocation, setAdjLocation] = useState(locations[0] || '');
  const [adjQty, setAdjQty] = useState('');
  const [adjReason, setAdjReason] = useState('Opening Stock');

  // Cement MT <-> Bag converter
  const [mtValue, setMtValue] = useState('1');
  const [bagKg, setBagKg] = useState('50');

  // Steel scrap entry
  const [scrapForm, setScrapForm] = useState({
    material: 'TMT Steel Cuttings',
    diameter: '12mm',
    quantityKg: '',
    ratePerKg: '',
    location: locations[0] || '',
    type: 'Added',
  });

  const selectedItem = items.find((i) => String(i.id) === adjItemId);
  const currentQty = selectedItem && adjLocation
    ? stock
        .filter(
          (s) =>
            s.location === adjLocation &&
            String(s.product).toLowerCase() === String(selectedItem.name).toLowerCase(),
        )
        .reduce((n, s) => n + (Number(s.quantity) || 0), 0)
    : 0;

  const submitAdjustment = (e: FormEvent) => {
    e.preventDefault();
    const qty = Number(adjQty);
    if (!selectedItem || !adjLocation || !Number.isFinite(qty) || qty < 0) {
      return notify('Select item, location, and enter a valid quantity');
    }
    const nextInv = setStock(stock, { ...selectedItem, businessId }, adjLocation, qty, businessId);
    const entry: Row = {
      id: Date.now(),
      date: new Date().toISOString().slice(0, 10),
      product: selectedItem.name,
      location: adjLocation,
      previousQty: currentQty,
      newQty: qty,
      reason: adjReason,
      createdBy,
      businessId,
    };
    onAdjustStock(nextInv, entry);
    setAdjQty('');
    notify('Opening stock / adjustment saved');
  };

  const submitScrap = (e: FormEvent) => {
    e.preventDefault();
    const kg = Number(scrapForm.quantityKg);
    const rate = Number(scrapForm.ratePerKg) || 0;
    if (!scrapForm.material.trim() || !(kg > 0) || !scrapForm.location) {
      return notify('Enter material, positive weight (kg), and location');
    }
    onAddScrap({
      id: Date.now(),
      date: new Date().toISOString().slice(0, 10),
      ...scrapForm,
      quantityKg: kg,
      ratePerKg: rate,
      value: Math.round(kg * rate * 100) / 100,
      createdBy,
      businessId,
    });
    setScrapForm({ ...scrapForm, quantityKg: '', ratePerKg: '' });
    notify('Steel scrap entry recorded');
  };

  const bagsCount =
    Number(bagKg) > 0 ? Math.round(((Number(mtValue) || 0) * 1000) / Number(bagKg) * 100) / 100 : 0;

  return (
    <div className="inv-scope" style={{ marginBottom: 16 }}>
      <div className="row-actions inv-tools" style={{ flexWrap: 'wrap', marginBottom: panel === 'none' ? 0 : 12 }}>
        {canEditStock && (
          <button
            type="button"
            className={panel === 'adjust' ? 'primary-btn' : 'secondary-btn'}
            onClick={() => setPanel(panel === 'adjust' ? 'none' : 'adjust')}
          >
            Opening Stock / Adjustment
          </button>
        )}
        <button
          type="button"
          className={panel === 'convert' ? 'primary-btn' : 'secondary-btn'}
          onClick={() => setPanel(panel === 'convert' ? 'none' : 'convert')}
        >
          MT ↔ Bag Converter
        </button>
        <button
          type="button"
          className={panel === 'scrap' ? 'primary-btn' : 'secondary-btn'}
          onClick={() => setPanel(panel === 'scrap' ? 'none' : 'scrap')}
        >
          Steel Scrap Inventory ({scrap.length})
        </button>
        <button type="button" className={panel === 'steel' ? 'primary-btn' : 'secondary-btn'} onClick={() => setPanel(panel === 'steel' ? 'none' : 'steel')}>
          Steel by Diameter
        </button>
        <button type="button" className={panel === 'ledger' ? 'primary-btn' : 'secondary-btn'} onClick={() => setPanel(panel === 'ledger' ? 'none' : 'ledger')}>
          Stock Ledger
        </button>
      </div>

      {panel === 'ledger' && <StockLedger records={records} businessId={businessId} items={items} locations={locations} />}
      {panel === 'steel' && <SteelByDiameter items={items} stock={stock} />}
      {panel === 'adjust' && (
        <div className="sa-card" style={{ display: 'grid', gap: 16 }}>
          <form className="sa-form" onSubmit={submitAdjustment}>
            <h3>Opening Stock &amp; Stock Adjustment</h3>
            <label>
              Product
              <select required value={adjItemId} onChange={(e) => setAdjItemId(e.target.value)}>
                <option value="">Select item</option>
                {items.map((i) => (
                  <option key={i.id} value={String(i.id)}>{i.name}</option>
                ))}
              </select>
            </label>
            <label>
              Shop / Godown
              <select required value={adjLocation} onChange={(e) => setAdjLocation(e.target.value)}>
                <option value="">Select location</option>
                {locations.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </label>
            <label>
              New quantity {selectedItem && adjLocation ? `(current: ${currentQty} ${selectedItem.unit || ''})` : ''}
              <input type="number" min="0" step="any" required value={adjQty} onChange={(e) => setAdjQty(e.target.value)} />
            </label>
            <label>
              Adjustment type / reason
              <select value={adjReason} onChange={(e) => setAdjReason(e.target.value)}>
                <option>Opening Stock</option>
                <option>Physical Audit Adjustment</option>
                <option>Damage / Wastage</option>
                <option>Return Restock</option>
              </select>
            </label>
            <button type="submit" className="primary-btn">Save stock</button>
          </form>

          {adjustments.length > 0 && (
            <div>
              <h4>Recent stock adjustments</h4>
              {[...adjustments].reverse().slice(0, 5).map((a) => (
                <p key={a.id} style={{ fontSize: 13 }}>
                  {a.date} · <b>{a.product}</b> ({a.location}): {a.previousQty} → {a.newQty} · {a.reason}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {panel === 'convert' && (
        <div className="sa-card sa-form">
          <h3>Cement MT to Bag Conversion</h3>
          <label>
            Metric Tons (MT)
            <input type="number" min="0" step="any" value={mtValue} onChange={(e) => setMtValue(e.target.value)} />
          </label>
          <label>
            Weight per Bag (kg)
            <input type="number" min="1" step="1" value={bagKg} onChange={(e) => setBagKg(e.target.value)} />
          </label>
          <p style={{ fontSize: 15 }}>
            <b>{mtValue || 0} MT</b> = <b>{bagsCount} bags</b> ({bagKg} kg each)
          </p>
        </div>
      )}

      {panel === 'scrap' && (
        <div className="sa-card" style={{ display: 'grid', gap: 16 }}>
          {canEditStock && (
            <form className="sa-form" onSubmit={submitScrap}>
              <h3>Record Steel Scrap</h3>
              <label>
                Material description
                <input required value={scrapForm.material} onChange={(e) => setScrapForm({ ...scrapForm, material: e.target.value })} />
              </label>
              <label>
                Diameter
                <input value={scrapForm.diameter} onChange={(e) => setScrapForm({ ...scrapForm, diameter: e.target.value })} placeholder="e.g. 12mm" />
              </label>
              <label>
                Entry type
                <select value={scrapForm.type} onChange={(e) => setScrapForm({ ...scrapForm, type: e.target.value })}>
                  <option value="Added">Scrap Added</option>
                  <option value="Sold">Scrap Sold</option>
                </select>
              </label>
              <label>
                Weight (kg)
                <input type="number" min="0.1" step="any" required value={scrapForm.quantityKg} onChange={(e) => setScrapForm({ ...scrapForm, quantityKg: e.target.value })} />
              </label>
              <label>
                Estimated rate / kg (₹)
                <input type="number" min="0" step="any" value={scrapForm.ratePerKg} onChange={(e) => setScrapForm({ ...scrapForm, ratePerKg: e.target.value })} />
              </label>
              <label>
                Location
                <select required value={scrapForm.location} onChange={(e) => setScrapForm({ ...scrapForm, location: e.target.value })}>
                  <option value="">Select location</option>
                  {locations.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </label>
              <button type="submit" className="primary-btn">Save scrap entry</button>
            </form>
          )}
          <div>
            <h4>Scrap Ledger</h4>
            {scrap.length === 0 ? (
              <p>No steel scrap entries recorded yet.</p>
            ) : (
              [...scrap].reverse().map((s) => (
                <p key={s.id} style={{ fontSize: 13 }}>
                  {s.date} · <b>{s.material}</b> ({s.diameter}) · {s.type}: {s.quantityKg} kg · {money(s.value)} · {s.location}
                </p>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}