// A credit note lowers a sale. It is not income and not an expense: it reduces net sales and what the customer owes
type Row = Record<string, any>;

export const nextNoteNo = (notes: Row[]) => `CN-${String(notes.length + 1).padStart(4, '0')}`;
export const noteTotal = (notes: Row[]) => Math.round(notes.reduce((n, r) => n + (Number(r.amount) || 0), 0) * 100) / 100;

// Credit notes were first kept inside Payments. Move them to their own list
export function migrateCreditNotes(records: Record<string, Row[]>) {
  const old = (records.Payments || []).filter((p) => p.kind === 'credit');
  if (!old.length) return records;
  const notes = [...(records['Credit Notes'] || [])];
  old.forEach((p) => notes.push({
    id: p.id, noteNo: nextNoteNo(notes), date: p.date, partyId: p.partyId, partyName: p.partyName, amount: p.amount, reason: p.note || 'Short delivery',
    source: 'Short delivery', location: p.location, status: 'Issued', businessId: p.businessId, createdBy: p.createdBy,
  }));
  return { ...records, Payments: (records.Payments || []).filter((p) => p.kind !== 'credit'), 'Credit Notes': notes };
}
