

export default function Status({ value }: { value: string }) {
  const v = (value || 'Active').toLowerCase();
  const cls =
    v.includes('pending') || v.includes('review') || v.includes('low')
      ? 'warning'
      : v.includes('transit') || v.includes('scheduled')
      ? 'info'
      : v.includes('cancel') || v.includes('inactive')
      ? 'danger'
      : 'success';
  return (
    <span className={`status ${cls}`}>
      <i />
      {value}
    </span>
  );
}

