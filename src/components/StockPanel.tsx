import { useState, type FormEvent } from 'react';

type Row = Record<string, any>;
type Props = { items: Row[]; stock: Row[]; locations: string[]; onSave: (item: Row, location: string, quantity: number) => void };

export default function StockPanel({ items, stock, locations, onSave }: Props) {
  const [itemId, setItemId] = useState('');
  const [location, setLocation] = useState('');
  const [quantity, setQuantity] = useState('');
  const item = items.find((i) => String(i.id) === itemId);
  const rows = item ? stock.filter((s) => String(s.product).toLowerCase() === String(item.name).toLowerCase()) : [];
  const current = rows.filter((s) => s.location === location).reduce((n, s) => n + (Number(s.quantity) || 0), 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!item || !location || quantity === '' || Number(quantity) < 0) return;
    onSave(item, location, Number(quantity));
    setQuantity('');
  };

  return (
    <form className="sa-card sa-form inv-scope" onSubmit={submit}>
      <h3>Update stock</h3>
      <label>Item
        <select required value={itemId} onChange={(e) => setItemId(e.target.value)}>
          <option value="">Select item</option>
          {items.map((i) => <option key={i.id} value={String(i.id)}>{i.name}</option>)}
        </select>
      </label>
      <label>Shop / godown
        <select required value={location} onChange={(e) => setLocation(e.target.value)}>
          <option value="">Select location</option>
          {locations.map((l) => <option key={l}>{l}</option>)}
        </select>
      </label>
      <label>New quantity{item && location ? ` (now ${current} ${item.unit || ''})` : ''}
        <input required type="number" min="0" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
      </label>
      <button type="submit" className="primary-btn">Save stock</button>
      {!locations.length && <p>Add a shop or godown first.</p>}
      {item && <p>{rows.length ? rows.map((r) => `${r.location}: ${r.quantity}`).join(', ') : 'No stock added yet.'}</p>}
    </form>
  );
}
