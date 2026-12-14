import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { formatAddress } from '../services/partners';

type Row = Record<string, any>;

type Props = {
  customers: Row[];
  selected: Row | null;
  onSelect: (customer: Row | null) => void;
  onRegister: (typedName: string) => void;
  canRegister: boolean;
};

const hay = (c: Row) => [c.name, c.gstNumber, c.phone, c.city, c.contactPerson].map((v) => String(v ?? '').toLowerCase());

export default function CustomerPicker({ customers, selected, onSelect, onRegister, canRegister }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? customers.filter((c) => hay(c).some((v) => v.includes(q))) : customers;
  }, [customers, query]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (c: Row) => {
    onSelect(c);
    setQuery('');
    setOpen(false);
  };

  // The last option in the list is always "Register new customer"
  const registerIndex = matches.length;
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive(Math.max(0, Math.min(active + 1, canRegister ? registerIndex : registerIndex - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(Math.max(active - 1, 0));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (active < matches.length) pick(matches[active]);
      else if (canRegister) onRegister(query.trim());
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  if (selected) {
    return (
      <div className="cp-selected">
        <div>
          <b>{selected.name}</b>
          <small>{[selected.type, selected.city].filter(Boolean).join(' · ')}</small>
        </div>
        <button type="button" className="secondary-btn compact" onClick={() => onSelect(null)}>Change customer</button>
      </div>
    );
  }

  return (
    <div className="cp" ref={box}>
      <input
        id="cp-input"
        required
        role="combobox"
        aria-expanded={open}
        aria-controls="cp-list"
        aria-autocomplete="list"
        aria-activedescendant={open ? `cp-opt-${active}` : undefined}
        autoComplete="off"
        placeholder="Search by name, GST number, mobile or city"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
        onKeyDown={onKey}
      />
      {open && (
        <ul id="cp-list" role="listbox" className="cp-list">
          {matches.length === 0 && (
            <li className="cp-empty">
              {customers.length === 0 ? 'No customers registered yet.' : <>No customer found for “{query.trim()}”.</>}
            </li>
          )}
          {matches.map((c, i) => (
            <li
              key={c.id}
              id={`cp-opt-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'on' : ''}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(c)}
            >
              <b>{c.name}</b>
              <small>{[c.gstNumber || 'No GST number', c.city, c.phone].filter(Boolean).join(' · ')}</small>
            </li>
          ))}
          {canRegister ? (
            <li
              id={`cp-opt-${registerIndex}`}
              role="option"
              aria-selected={active === registerIndex}
              className={`cp-register ${active === registerIndex ? 'on' : ''}`}
              onMouseEnter={() => setActive(registerIndex)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onRegister(query.trim())}
            >
              <UserPlus size={20} />
              <span>
                <b>{query.trim() ? <>Register “{query.trim()}” as a new customer</> : 'Register new customer'}</b>
                <small>Opens the customer form, then brings you back to this invoice</small>
              </span>
            </li>
          ) : (
            <li className="cp-empty">Customer not listed? Ask your administrator to register them.</li>
          )}
        </ul>
      )}
    </div>
  );
}

export function CustomerDetails({ customer }: { customer: Row }) {
  const items: [string, string][] = [
    ['GST number', customer.gstNumber || 'Unregistered'],
    ['PAN number', customer.pan],
    ['Contact person', customer.contactPerson],
    ['Mobile number', customer.phone],
    ['Email', customer.email],
    ['Address', formatAddress(customer)],
  ];
  return (
    <dl className="cp-details">
      {items.filter(([, v]) => v).map(([label, value]) => (
        <div key={label} className={label === 'Address' ? 'wide' : ''}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}