import { type Row } from '../../lib/schema';
import { type RoleName } from '../../rbac/rbac';
import DataPage from '../common/DataPage';

interface PartiesPageProps {
  title: string;
  role: RoleName;
  businessId: string | number | undefined;
  records: Record<string, Row[]>;
  balances: Row[];
  scopedPageRecords: Row[];
  save: (data: Record<string, Row[]>) => void;
  notify: (msg: string) => void;
}

export default function PartiesPage({
  title,
  role,
  businessId,
  records,
  balances,
  scopedPageRecords,
  save,
  notify,
}: PartiesPageProps) {
  const rows = balances.filter((b) => scopedPageRecords.some((r) => r.id === b.id));

  const handleSave = (edited: Row[], message: string) => {
    const cleanedRows = edited.map(
      ({ receivable, payable, purchaseTotal, paidTotal, ...record }) => record
    );
    const shownIds = new Set(scopedPageRecords.map((r) => r.id));
    const hiddenRows = (records['Business Partners'] || []).filter((r) => !shownIds.has(r.id));

    save({
      ...records,
      'Business Partners': [
        ...hiddenRows,
        ...cleanedRows.map((r) => ({ ...r, businessId })),
      ],
    });
    notify(message);
  };

  return (
    <DataPage
      key={title}
      title={title}
      rows={rows}
      allRows={records['Business Partners'] || []}
      siblings={records['Business Partners'] || []}
      role={role}
      onAddMaster={() => ''}
      onSave={handleSave}
      notify={notify}
    />
  );
}