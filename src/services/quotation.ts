import { applyBills } from './stock';

type Row = Record<string, any>;

// Turns an accepted quotation into an invoice after checking stock and credit limit
export function convertQuote(quote: Row[], stock: Row[], bills: Row[], customers: Row[]) {
  const need = new Map<string, number>();
  for (const line of quote) {
    const id = `${line.location}|${line.product}`;
    const total = (need.get(id) || 0) + Number(line.quantity);
    need.set(id, total);
    const have = stock
      .filter((s) => s.location === line.location && s.product === line.product)
      .reduce((n, s) => n + (Number(s.quantity) || 0), 0);
    if (total > have) return { error: `Only ${have} of ${line.product} is in stock at ${line.location}` };
  }
  const customer = customers.find((c) => String(c.id) === String(quote[0].partnerId));
  const value = quote.reduce((n, l) => n + Number(l.total || 0), 0);
  if (customer && !['Architect', 'Broker'].includes(customer.type) && value > (Number(customer.creditLimit) || 0) - (Number(customer.outstanding) || 0))
    return { error: 'Customer credit limit exceeded' };

  const invoiceNo = `SO-${Date.now()}`;
  const lines = quote.map((l, i) => ({
    ...l, id: `${invoiceNo}-${i + 1}`, order: invoiceNo, orderId: invoiceNo, quotationNo: l.order,
    date: new Date().toISOString().slice(0, 10), dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), status: 'Approved', stockApplied: false,
    ...(i === 0 ? { receivedAmount: 0 } : {}),
  }));
  const result = applyBills(stock, bills, [...bills, ...lines]);
  return { invoiceNo, stock: result.stock, bills: result.bills };
}