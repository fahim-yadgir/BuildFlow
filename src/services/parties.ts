// A party can be a customer (we sell to them), a supplier (we buy from them) or both
type Row = Record<string, any>;

export const PARTY_TYPES = ['Customer', 'Supplier', 'Customer + Supplier'];

export const partyTypeOf = (p: Row): string =>
  p.partyType || (['Supplier', 'Transporter'].includes(p.type) ? 'Supplier' : 'Customer');
export const isCustomer = (p: Row) => partyTypeOf(p).includes('Customer');
export const isSupplier = (p: Row) => partyTypeOf(p).includes('Supplier');

// Older records used the category "Supplier". Move that into partyType
export function normalizeParties(records: Record<string, Row[]>) {
  const parties = (records['Business Partners'] || []).map((p) => ({
    ...p, partyType: partyTypeOf(p), type: p.type === 'Supplier' ? 'Wholesaler' : p.type,
  }));
  return { ...records, 'Business Partners': parties };
}