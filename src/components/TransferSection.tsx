import { useState, type ComponentProps } from 'react';
import StockTransfer from '../pages/admin/StockTransfer';

export default function TransferSection(props: ComponentProps<typeof StockTransfer>) {
  const [open, setOpen] = useState(false);
  return (
    <div className="inv-scope" style={{ marginBottom: 16 }}>
      <button type="button" className="secondary-btn" onClick={() => setOpen(!open)}>{open ? 'Close stock transfer' : 'Stock Transfer'}</button>
      {open && <StockTransfer {...props} />}
    </div>
  );
}
