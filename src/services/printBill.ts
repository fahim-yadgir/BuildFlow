type Row = Record<string, any>;

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const money = (v: number) => `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const round2 = (n: number) => Math.round(n * 100) / 100;

export function totals(lines: Row[]) {
  const taxable = round2(lines.reduce((n, l) => n + round2((Number(l.quantity) || 0) * (Number(l.rate) || 0)), 0));
  const total = round2(lines.reduce((n, l) => n + round2((Number(l.quantity) || 0) * (Number(l.rate) || 0) * (1 + (Number(l.gstRate) || 0) / 100)), 0));
  return { taxable, total, tax: round2(total - taxable) };
}

export const isInterState = (a?: string, b?: string) => !!a && !!b && a.slice(0, 2) !== b.slice(0, 2);

export function printBill(lines: Row[], seller: { name?: string; gst?: string; address?: string }) {
  const win = window.open('', '_blank');
  if (!win) return window.alert('Allow pop-ups to print the invoice');
  const b = lines[0];
  const t = totals(lines);
  const taxRows = isInterState(seller.gst, b.gstNumber)
    ? `<p>IGST: ${money(t.tax)}</p>`
    : `<p>CGST: ${money(round2(t.tax / 2))}<br>SGST: ${money(round2(t.tax - round2(t.tax / 2)))}</p>`;
  const billTo = [
    `<b>${esc(b.retailer)}</b>`,
    b.customerAddress && esc(b.customerAddress),
    b.customerPhone && `Mobile: ${esc(b.customerPhone)}`,
    `GSTIN: ${esc(b.gstNumber || 'Unregistered')}`,
  ].filter(Boolean).join('<br>');
  win.document.write(`<!doctype html><title>${esc(b.order)}</title>
<style>body{font-family:Georgia,serif;font-size:16px;padding:28px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #888;padding:8px;text-align:left}.top{display:flex;justify-content:space-between;gap:20px}.sum{text-align:right}h1{margin:0}</style>
<div class="top"><div><h1>${esc(seller.name)}</h1><p>${esc(seller.address)}<br>GSTIN: ${esc(seller.gst)}</p></div>
<div><h2>TAX INVOICE</h2><p>Invoice no: ${esc(b.order)}<br>Date: ${esc(b.date)}<br>PO no: ${esc(b.poNumber)}<br>PO date: ${esc(b.poDate)}</p></div></div>
<p><b>Bill to:</b><br>${billTo}</p>
<table><tr><th>#</th><th>Product</th><th>Qty</th><th>Rate</th><th>GST %</th><th>Amount</th></tr>
${lines.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.product)}</td><td>${esc(l.quantity)}</td><td>${money(Number(l.rate) || 0)}</td><td>${esc(l.gstRate ?? 0)}</td><td>${money(totals([l]).total)}</td></tr>`).join('')}</table>
<div class="sum"><p>Taxable value: ${money(t.taxable)}</p>${taxRows}<h2>Total: ${money(t.total)}</h2></div>
<p style="margin-top:60px;text-align:right">Authorised signatory</p>`);
  win.document.close();
  win.print();
}