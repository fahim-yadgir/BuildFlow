import { stateFromGst } from './partners';

type Row = Record<string, any>;

export type Seller = {
  name: string; address: string; gst: string; pan: string; phone: string; email: string;
};

export const sellerKey = (businessKey: unknown) => `alq_seller_${businessKey}`;

// Business details are filled once and reused on every invoice
export function loadSeller(businessKey: unknown, fallbackName = ''): Seller {
  const blank: Seller = { name: fallbackName, address: '', gst: '', pan: '', phone: '', email: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(sellerKey(businessKey)) || '{}');
    return { ...blank, ...saved, name: saved.name || fallbackName };
  } catch {
    return blank;
  }
}

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const amount = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (v: number) => `₹${amount(v)}`;
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const isInterState = (sellerGst?: string, placeOfSupply?: string) => {
  const from = stateFromGst(sellerGst);
  return !!from && !!placeOfSupply && from !== placeOfSupply;
};

export const lineAmount = (l: Row) => round2((Number(l.quantity) || 0) * (Number(l.rate) || 0));

// Tax is worked out once per HSN and GST rate, the way it appears in the invoice summary
export function totals(lines: Row[], interState = false) {
  const groups = new Map<string, { hsn: string; rate: number; taxable: number }>();
  lines.forEach((l) => {
    const hsn = String(l.hsn ?? '').trim();
    const rate = Number(l.gstRate) || 0;
    const g = groups.get(`${hsn}|${rate}`) ?? { hsn, rate, taxable: 0 };
    g.taxable = round2(g.taxable + lineAmount(l));
    groups.set(`${hsn}|${rate}`, g);
  });
  const rows = [...groups.values()].map((g) => {
    const half = interState ? 0 : round2((g.taxable * g.rate) / 200);
    const tax = round2((g.taxable * g.rate) / 100);
    return { ...g, cgst: half, sgst: half, igst: interState ? tax : 0, tax };
  });
  const sum = (k: 'taxable' | 'cgst' | 'sgst' | 'igst' | 'tax') => round2(rows.reduce((n, r) => n + r[k], 0));
  const taxable = sum('taxable');
  const tax = sum('tax');
  return { rows, taxable, cgst: sum('cgst'), sgst: sum('sgst'), igst: sum('igst'), tax, total: round2(taxable + tax) };
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

// Indian numbering: crore, lakh, thousand
function words(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
  for (const [size, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']] as const) {
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
  }
  return '';
}

export function rupeesInWords(value: number) {
  const paise = Math.round(value * 100);
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return `${words(rupees) || 'Zero'} Rupees${rest ? ` and ${words(rest)} Paise` : ''}`;
}

const date = (v: unknown) => String(v ?? '').split('-').reverse().join('/');

export function invoiceHtml(lines: Row[], seller: Seller) {
  const b = lines[0];
  const inter = b.interState ?? isInterState(seller.gst, stateFromGst(b.gstNumber));
  const t = totals(lines, inter);
  const taxLines: [string, number][] = [];
  t.rows.forEach((g) => {
    if (inter) taxLines.push([`IGST @${g.rate}%`, g.igst]);
    else taxLines.push([`CGST @${g.rate / 2}%`, g.cgst], [`SGST @${g.rate / 2}%`, g.sgst]);
  });
  const heads = inter ? ['IGST'] : ['CGST', 'SGST'];
  const party = (title: string, name: string, address: string, extra: string) =>
    `<td><p class="label">${title}</p><h3>${esc(name)}</h3><p>Address: ${esc(address)}</p>${extra}</td>`;

  return `<!doctype html><meta charset="utf-8"><title>${b.quote ? 'Quotation' : 'Invoice'} ${esc(b.order)}</title>
<style>
@page{size:A4;margin:10mm}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Roboto,Arial,sans-serif;font-size:12px;color:#111;max-width:190mm;margin:0 auto;padding:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
table{width:100%;border-collapse:collapse;table-layout:fixed}
td,th{border:1px solid #222;padding:6px 8px;vertical-align:top;overflow-wrap:anywhere}
th{background:#e6e6e6;font-size:11px}
.r{text-align:right}.c{text-align:center}
.bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-weight:700}
.copy{border:1px solid #888;color:#555;padding:2px 8px;margin-left:8px;font-weight:400}
h2{font-size:16px;text-transform:uppercase}h3{font-size:13px;margin:3px 0}
.label{font-weight:700;text-transform:uppercase}
.items tbody td{border-top:0;border-bottom:0}
.items .fill td{height:var(--fill)}
.items small{display:block;color:#666}
.items .total td{border:1px solid #222;background:#e6e6e6;font-weight:700}
.gap{margin-top:8px}
.sign{height:48px}
tr{page-break-inside:avoid}
</style>
<div class="bar"><div>${b.quote ? 'QUOTATION' : 'TAX INVOICE<span class="copy">ORIGINAL FOR RECIPIENT</span>'}</div></div>
<table>
<tr><td rowspan="2" style="width:50%"><h2>${esc(seller.name)}</h2><p>${esc(seller.address)}</p>
<p><b>GSTIN:</b> ${esc(seller.gst)}</p><p><b>Mobile:</b> ${esc(seller.phone)}</p><p><b>PAN Number:</b> ${esc(seller.pan)}</p><p><b>Email:</b> ${esc(seller.email)}</p></td>
<td class="c"><b>${b.quote ? 'Quotation' : 'Invoice'} No.</b><br>${esc(b.order)}</td><td class="c"><b>${b.quote ? 'Quotation' : 'Invoice'} Date</b><br>${esc(date(b.date))}</td></tr>
<tr>${b.poDate ? `<td class="c"><b>P.O. No.</b><br>${esc(b.poNumber || '-')}</td><td class="c"><b>P.O. Date</b><br>${esc(date(b.poDate))}</td>` : `<td colspan="2" class="c"><b>P.O. No.</b><br>${esc(b.poNumber || '-')}</td>`}</tr>
</table>
<table><tr>
${party('Bill to', b.retailer, b.customerAddress, `<p>GSTIN: ${esc(b.gstNumber || 'Unregistered')}</p><p>Place of Supply: ${esc(b.placeOfSupply || b.customerState)}</p>`)}
${party('Ship to', b.shipName || b.retailer, b.shipAddress || b.customerAddress, '')}
</tr></table>
<table class="items" style="--fill:${Math.max(20, 260 - lines.length * 40)}px">
<colgroup><col style="width:7%"><col style="width:45%"><col style="width:12%"><col style="width:10%"><col style="width:12%"><col style="width:14%"></colgroup>
<thead><tr><th>S.NO.</th><th>ITEMS</th><th>HSN</th><th>QTY.</th><th>RATE</th><th>AMOUNT</th></tr></thead>
<tbody>
${lines.map((l, i) => `<tr><td class="c">${i + 1}</td><td>${esc(l.product)}<small>${esc(l.detail)}</small></td><td class="c">${esc(l.hsn)}</td><td class="c">${esc(l.quantity)} ${esc(l.unit)}</td><td class="r">${amount(Number(l.rate) || 0)}</td><td class="r">${amount(lineAmount(l))}</td></tr>`).join('')}
<tr class="fill"><td></td><td></td><td></td><td></td><td></td><td></td></tr>
${taxLines.map(([label, value]) => `<tr><td></td><td class="r"><i><b>${label}</b></i></td><td></td><td></td><td></td><td class="r">₹ ${amount(value)}</td></tr>`).join('')}
<tr class="total"><td></td><td class="r">TOTAL</td><td></td><td class="c">${round2(lines.reduce((n, l) => n + (Number(l.quantity) || 0), 0))}</td><td></td><td class="r">₹ ${amount(t.total)}</td></tr>
</tbody></table>
<table class="gap">
<tr><th rowspan="2">HSN/SAC</th><th rowspan="2">Taxable Value</th>${heads.map((h) => `<th colspan="2">${h}</th>`).join('')}<th rowspan="2">Total Tax Amount</th></tr>
<tr>${heads.map(() => '<th>Rate</th><th>Amount</th>').join('')}</tr>
${t.rows.map((g) => `<tr class="r"><td>${esc(g.hsn || '-')}</td><td>${amount(g.taxable)}</td>${inter ? `<td>${g.rate}%</td><td>${amount(g.igst)}</td>` : `<td>${g.rate / 2}%</td><td>${amount(g.cgst)}</td><td>${g.rate / 2}%</td><td>${amount(g.sgst)}</td>`}<td>₹ ${amount(g.tax)}</td></tr>`).join('')}
<tr class="r"><td><b>Total</b></td><td>${amount(t.taxable)}</td>${inter ? `<td></td><td>${amount(t.igst)}</td>` : `<td></td><td>${amount(t.cgst)}</td><td></td><td>${amount(t.sgst)}</td>`}<td><b>₹ ${amount(t.tax)}</b></td></tr>
</table>
<table class="gap"><tr><td><b>Total Amount (in words)</b><br>${rupeesInWords(t.total)}</td></tr>
<tr><td class="c"><div class="sign"></div>Authorised Signatory For<br>${esc(seller.name)}</td></tr></table>`;
}

export function printBill(lines: Row[], seller: Seller) {
  const win = window.open('', '_blank');
  if (!win) return window.alert('Allow pop-ups to print the invoice');
  win.document.write(invoiceHtml(lines, seller));
  win.document.close();
  win.print();
}