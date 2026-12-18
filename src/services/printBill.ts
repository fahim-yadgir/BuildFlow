import { stateFromGst } from './partners';

type Row = Record<string, any>;

export type Seller = {
  name: string; address: string; gst: string; pan: string; phone: string; email: string; logo?: string; signature?: string; terms?: string;
  bank?: { holder: string; name: string; account: string; ifsc: string };
};

// Every shop prints its own name, address, GSTIN and logo. Missing details come from the business profile
export function sellerForShop(shop: Row | undefined, fallback: Seller): Seller {
  if (!shop) return fallback;
  const address = [shop.address, shop.city, shop.state, shop.pincode].filter(Boolean).join(', ');
  return {
    name: shop.legalName || shop.name || fallback.name,
    address: address || fallback.address,
    gst: shop.gstNumber || fallback.gst,
    pan: shop.pan || fallback.pan,
    phone: shop.phone || fallback.phone,
    email: shop.email || fallback.email,
    logo: shop.logo || fallback.logo,
    signature: shop.signature || fallback.signature,
    terms: shop.terms || fallback.terms,
    bank: shop.bankAccount || shop.bankIfsc || shop.bankHolder || shop.bankName
      ? { holder: shop.bankHolder || '', name: shop.bankName || '', account: shop.bankAccount || '', ifsc: shop.bankIfsc || '' } : fallback.bank,
  };
}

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
  const quote = !!b.quote;
  const inter = b.interState ?? isInterState(seller.gst, stateFromGst(b.gstNumber));
  // Additional charges (delivery, loading ...) are billed like items, with their own GST
  const charges: Row[] = (b.charges || []).map((c: Row) => ({ product: c.label, quantity: 1, rate: Number(c.amount) || 0, gstRate: Number(c.gstRate) || 0, hsn: '', isCharge: true }));
  const all = [...lines, ...charges];
  const t = totals(all, inter);
  const heads = inter ? ['IGST'] : ['CGST', 'SGST'];
  const doc = quote ? 'Quotation' : 'Invoice';
  const received = Number(b.receivedAmount) || 0;
  const bank = seller.bank;
  const hasBank = !!(bank && (bank.holder || bank.account || bank.ifsc || bank.name));
  const row = (l: Row, i: number) => {
    const taxable = lineAmount(l);
    const tax = round2((taxable * (Number(l.gstRate) || 0)) / 100);
    return `<tr><td class="c">${i + 1}</td><td>${esc(l.product)}${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</td><td class="c">${esc(l.hsn || '-')}</td><td class="c">${l.isCharge ? '-' : `${esc(l.quantity)} ${esc(l.unit)}`}</td><td class="r">${amount(Number(l.rate) || 0)}</td><td class="r">${amount(tax)}<small>(${Number(l.gstRate) || 0}%)</small></td><td class="r">${amount(taxable + tax)}</td></tr>`;
  };

  return `<!doctype html><meta charset="utf-8"><title>${doc} ${esc(b.order)}</title>
<style>
@page{size:A4;margin:10mm}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Roboto,Arial,sans-serif;font-size:12px;color:#111;max-width:190mm;margin:0 auto;padding:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
table{width:100%;border-collapse:collapse;table-layout:fixed}
td,th{border:1px solid #222;padding:6px 8px;vertical-align:top;overflow-wrap:anywhere}
th{background:#e6e6e6;font-size:11px}
.r{text-align:right}.c{text-align:center}
.bar{margin-bottom:8px;font-size:14px}
.copy{border:1px solid #888;color:#555;padding:2px 8px;margin-left:8px;font-size:11px}
.head{display:flex;gap:12px;align-items:flex-start}.head img{max-width:80px;max-height:80px;object-fit:contain}
h2{font-size:17px}h3{font-size:13px;margin:3px 0}
.label{font-weight:700;text-transform:uppercase}
.items tbody td{border-top:0;border-bottom:0}
.items .fill td{height:var(--fill)}
.items small{display:block;color:#666;font-size:10px}
.items .total td{border:1px solid #222;background:#e6e6e6;font-weight:700}
.gap{margin-top:8px}
.terms{white-space:pre-line}
.sign{height:60px;display:flex;align-items:flex-end;justify-content:center}.sign img{max-height:56px;max-width:150px}
tr{page-break-inside:avoid}
</style>
<div class="bar">${quote ? 'QUOTATION' : `TAX INVOICE<span class="copy">ORIGINAL FOR RECIPIENT</span>`}</div>
<table>
<tr><td rowspan="2" style="width:52%"><div class="head">${seller.logo?.startsWith('data:image/') ? `<img src="${seller.logo}" alt="">` : ''}<div><h2>${esc(seller.name)}</h2><p>${esc(seller.address)}</p>
${seller.phone ? `<p><b>Mobile:</b> ${esc(seller.phone)}</p>` : ''}${seller.email ? `<p><b>Email:</b> ${esc(seller.email)}</p>` : ''}${seller.gst ? `<p><b>GSTIN:</b> ${esc(seller.gst)}</p>` : ''}${seller.pan ? `<p><b>PAN:</b> ${esc(seller.pan)}</p>` : ''}</div></div></td>
<td class="c"><b>${doc} No.</b><br>${esc(b.order)}</td><td class="c"><b>${doc} Date</b><br>${esc(date(b.date))}</td><td class="c"><b>${quote ? 'Valid Till' : 'Due Date'}</b><br>${esc(date(b.dueDate) || '-')}</td></tr>
<tr><td colspan="3"><b>PO No.</b><br>${esc(b.poNumber || '-')}${b.poDate ? ` &nbsp; <b>PO Date</b> ${esc(date(b.poDate))}` : ''}</td></tr>
</table>
<table><tr><td><p class="label">Bill to</p><h3>${esc(b.retailer)}</h3><p>Address: ${esc(b.customerAddress)}</p>${b.gstNumber ? `<p>GSTIN: ${esc(b.gstNumber)}</p>` : ''}${b.placeOfSupply || b.customerState ? `<p>Place of Supply: ${esc(b.placeOfSupply || b.customerState)}</p>` : ''}</td>
${b.shipName || b.shipAddress ? `<td><p class="label">Ship to</p><h3>${esc(b.shipName || b.retailer)}</h3><p>Address: ${esc(b.shipAddress || b.customerAddress)}</p></td>` : ''}</tr></table>
<table class="items" style="--fill:${Math.max(20, 300 - all.length * 40)}px">
<colgroup><col style="width:7%"><col style="width:35%"><col style="width:12%"><col style="width:11%"><col style="width:11%"><col style="width:10%"><col style="width:14%"></colgroup>
<thead><tr><th>S.NO.</th><th>ITEMS</th><th>HSN</th><th>QTY.</th><th>RATE</th><th>TAX</th><th>AMOUNT</th></tr></thead>
<tbody>
${all.map(row).join('')}
<tr class="fill"><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
<tr class="total"><td></td><td class="r">TOTAL</td><td></td><td class="c">${round2(lines.reduce((n, l) => n + (Number(l.quantity) || 0), 0))}</td><td></td><td class="r">₹ ${amount(t.tax)}</td><td class="r">₹ ${amount(t.total)}</td></tr>
${quote ? '' : `<tr class="total"><td></td><td class="r">RECEIVED AMOUNT</td><td></td><td></td><td></td><td></td><td class="r">₹ ${amount(received)}</td></tr>`}
</tbody></table>
<table class="gap">
<tr><th rowspan="2">HSN/SAC</th><th rowspan="2">Taxable Value</th>${heads.map((h) => `<th colspan="2">${h}</th>`).join('')}<th rowspan="2">Total Tax Amount</th></tr>
<tr>${heads.map(() => '<th>Rate</th><th>Amount</th>').join('')}</tr>
${t.rows.map((g) => `<tr class="r"><td>${esc(g.hsn || '-')}</td><td>${amount(g.taxable)}</td>${inter ? `<td>${g.rate}%</td><td>${amount(g.igst)}</td>` : `<td>${g.rate / 2}%</td><td>${amount(g.cgst)}</td><td>${g.rate / 2}%</td><td>${amount(g.sgst)}</td>`}<td>₹ ${amount(g.tax)}</td></tr>`).join('')}
</table>
<table class="gap"><tr><td><b>Total Amount (in words)</b><br>${rupeesInWords(t.total)}${b.invoiceNote ? `<br><br><b>Note:</b> ${esc(b.invoiceNote)}` : ''}</td></tr></table>
<table><tr>
${hasBank ? `<td style="width:30%"><b>Bank Details</b>${bank?.holder ? `<p>Name: ${esc(bank.holder)}</p>` : ''}${bank?.ifsc ? `<p>IFSC Code: ${esc(bank.ifsc)}</p>` : ''}${bank?.account ? `<p>Account No: ${esc(bank.account)}</p>` : ''}${bank?.name ? `<p>Bank: ${esc(bank.name)}</p>` : ''}</td>` : ''}
${seller.terms ? `<td><b>Terms and Conditions</b><p class="terms">${esc(seller.terms)}</p></td>` : ''}
<td class="c" style="width:28%"><div class="sign">${seller.signature?.startsWith('data:image/') ? `<img src="${seller.signature}" alt="">` : ''}</div>Authorised Signatory For<br>${esc(seller.name)}</td></tr></table>`;
}

export function printBill(lines: Row[], seller: Seller) {
  const win = window.open('', '_blank');
  if (!win) return window.alert('Allow pop-ups to print the invoice');
  win.document.write(invoiceHtml(lines, seller));
  win.document.close();
  win.print();
}
// Credit note print. Same header as the invoice, then the customer, the reason and the amount
export function creditNoteHtml(note: Row, seller: Seller, party: Row) {
  const address = [party.address, party.city, party.state, party.pincode].filter(Boolean).join(', ');
  return `<!doctype html><meta charset="utf-8"><title>Credit Note ${esc(note.noteNo)}</title>
<style>
@page{size:A4;margin:10mm}*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Roboto,Arial,sans-serif;font-size:12px;color:#111;max-width:190mm;margin:0 auto;padding:8px}
table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{border:1px solid #222;padding:8px;vertical-align:top}
.head{display:flex;gap:12px}.head img{max-width:80px;max-height:80px;object-fit:contain}.c{text-align:center}.r{text-align:right}
.sign{height:60px;display:flex;align-items:flex-end;justify-content:center}.sign img{max-height:56px;max-width:150px}.gap{margin-top:8px}
</style>
<p style="margin-bottom:8px;font-size:14px">CREDIT NOTE</p>
<table><tr><td rowspan="2" style="width:52%"><div class="head">${seller.logo?.startsWith('data:image/') ? `<img src="${seller.logo}" alt="">` : ''}<div><h2>${esc(seller.name)}</h2><p>${esc(seller.address)}</p>${seller.phone ? `<p><b>Mobile:</b> ${esc(seller.phone)}</p>` : ''}${seller.gst ? `<p><b>GSTIN:</b> ${esc(seller.gst)}</p>` : ''}</div></div></td>
<td class="c"><b>Credit Note No.</b><br>${esc(note.noteNo)}</td><td class="c"><b>Date</b><br>${esc(date(note.date))}</td></tr>
<tr><td colspan="2"><b>Against Invoice</b><br>${esc(note.order || '-')}</td></tr></table>
<table class="gap"><tr><td><b>CUSTOMER</b><h3>${esc(note.partyName)}</h3><p>Address: ${esc(address)}</p>${party.gstNumber ? `<p>GSTIN: ${esc(party.gstNumber)}</p>` : ''}</td></tr></table>
<table class="gap"><thead><tr><th style="width:70%">REASON</th><th>AMOUNT</th></tr></thead><tbody><tr style="height:120px"><td>${esc(note.reason)}</td><td class="r">₹ ${amount(Number(note.amount) || 0)}</td></tr>
<tr><td class="r"><b>TOTAL CREDIT</b></td><td class="r"><b>₹ ${amount(Number(note.amount) || 0)}</b></td></tr></tbody></table>
<table class="gap"><tr><td><b>Amount (in words)</b><br>${rupeesInWords(Number(note.amount) || 0)}</td></tr></table>
<table class="gap"><tr><td class="c" style="width:40%;margin-left:auto"><div class="sign">${seller.signature?.startsWith('data:image/') ? `<img src="${seller.signature}" alt="">` : ''}</div>Authorised Signatory For<br>${esc(seller.name)}</td></tr></table>`;
}

export function printCreditNote(note: Row, seller: Seller, party: Row) {
  const win = window.open('', '_blank');
  if (!win) return window.alert('Allow pop-ups to print the credit note');
  win.document.write(creditNoteHtml(note, seller, party));
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}