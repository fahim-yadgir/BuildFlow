// Balances are always worked out from bills and payments, so they can never drift
type Row = Record<string, any>;

const total = (rows: Row[], key = 'total') => Math.round(rows.reduce((n, r) => n + (Number(r[key]) || 0), 0) * 100) / 100;

// receivable: customer has to pay us. payable: we have to pay the supplier
export function withBalances(records: Record<string, Row[]>, businessId: unknown): Row[] {
  const mine = (name: string) => (records[name] || []).filter((r) => r.businessId === businessId);
  const bills = mine('Sales Orders').filter((b) => b.status !== 'Cancelled');
  const purchases = mine('Procurement').filter((p) => p.status === 'Received');
  const payments = mine('Payments');
  return mine('Business Partners').map((party): Row => {
    const paid = (kind: string) => total(payments.filter((p) => p.kind === kind && String(p.partyId) === String(party.id)), 'amount');
    const noteSum = total(mine('Credit Notes').filter((n) => String(n.partyId) === String(party.id)), 'amount');
    const sold = bills.filter((b) => (b.partnerId !== undefined ? String(b.partnerId) === String(party.id) : b.retailer === party.name));
    // The stored "outstanding" is the opening balance from before using this software
    // Suppliers have no outstanding or opening balance
    const supplierOnly = party.partyType === 'Supplier';
    const bought = purchases.filter((p) => p.supplier === party.name);
    // A credit note (short delivery) reduces what the customer owes. Freight is owed to the transporter
    const receivable = total([{ total: supplierOnly ? 0 : party.outstanding }, ...sold, { total: -paid('received') }, { total: -noteSum }]);
    const freight = mine('Transportation').filter((t) => t.status !== 'Cancelled' && t.transporter === party.name);
    const payable = total([...bought, ...freight.map((t) => ({ total: t.freight })), { total: -paid('paid') }]);
    return { ...party, receivable, payable, purchaseTotal: total([...bought, ...freight.map((t) => ({ total: t.freight }))]), paidTotal: paid('paid') };
  });
}

export const asCustomers = (parties: Row[]) => parties.map((p): Row => ({ ...p, outstanding: p.receivable }));
export const PAYMENT_MODES = ['Cash', 'UPI', 'Bank transfer', 'Cheque'];

// Paid amount of every purchase bill. Payments not made against a bill settle the oldest bills first
export function paidPerBill(bills: { id: string; supplier: string; date: string; total: number }[], parties: Row[], payments: Row[]) {
  const paid = new Map<string, number>();
  parties.forEach((party) => {
    const own = bills.filter((b) => b.supplier === party.name).sort((a, b) => a.date.localeCompare(b.date));
    let loose = 0;
    payments.filter((p) => p.kind === 'paid' && String(p.partyId) === String(party.id)).forEach((p) => {
      const bill = own.find((b) => b.id === p.billId);
      const used = bill ? Math.min(Number(p.amount), bill.total - (paid.get(bill.id) || 0)) : 0;
      if (bill) paid.set(bill.id, (paid.get(bill.id) || 0) + used);
      loose += Number(p.amount) - used;
    });
    own.forEach((b) => {
      const used = Math.max(0, Math.min(loose, b.total - (paid.get(b.id) || 0)));
      paid.set(b.id, (paid.get(b.id) || 0) + used);
      loose -= used;
    });
  });
  return paid;
}