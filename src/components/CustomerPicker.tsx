
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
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

const getSearchValues = (customer: Row) => [
  customer.name,
  customer.gstNumber,
  customer.phone,
  customer.city,
  customer.contactPerson,
  customer.email,
  customer.pan,
  customer.state,
  customer.address,
]
  .map((value) => String(value ?? '').toLowerCase());

export default function CustomerPicker({
  customers,
  selected,
  onSelect,
  onRegister,
  canRegister,
}: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const search = query.trim().toLowerCase();

    if (!search) {
      return customers;
    }

    return customers.filter((customer) =>
      getSearchValues(customer).some((value) => value.includes(search))
    );
  }, [customers, query]);

  const registerIndex = matches.length;
  const maxIndex = matches.length - 1 + (canRegister ? 1 : 0);

  useEffect(() => {
    const closeDropdown = (event: MouseEvent) => {
      if (
        box.current &&
        !box.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', closeDropdown);

    return () => {
      document.removeEventListener('mousedown', closeDropdown);
    };
  }, []);

  useEffect(() => {
    if (!selected && open) {
      input.current?.focus();
    }
  }, [selected, open]);

  const pickCustomer = (customer: Row) => {
    onSelect(customer);
    setQuery('');
    setOpen(false);
    setActive(0);
  };

  const changeCustomer = () => {
    onSelect(null);
    setQuery('');
    setActive(0);
    setOpen(true);
  };

  const handleTyping = (value: string) => {
    const search = value.trim().toLowerCase();

    const exactMatches = search
      ? customers.filter(
          (customer) =>
            String(customer.name ?? '').trim().toLowerCase() === search
        )
      : [];

    if (exactMatches.length === 1) {
      pickCustomer(exactMatches[0]);
      return;
    }

    setQuery(value);
    setOpen(true);
    setActive(0);
  };

  const handleRegister = () => {
    const name = query.trim();

    if (!canRegister) {
      return;
    }

    onRegister(name);
    setOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();

      setOpen(true);
      setActive((current) =>
        Math.min(current + 1, Math.max(0, maxIndex))
      );

      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();

      setActive((current) => Math.max(current - 1, 0));

      return;
    }

    if (event.key === 'Enter' && open) {
      event.preventDefault();

      if (active < matches.length && matches[active]) {
        pickCustomer(matches[active]);
        return;
      }

      if (canRegister && active === registerIndex) {
        handleRegister();
      }

      return;
    }

    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
  };

  if (selected) {
    return (
      <div className="cp-selected">
        <div className="cp-selected-info">
          <b>{selected.name}</b>

          <small>
            {[
              selected.type,
              selected.city,
              selected.state,
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
        </div>

        <button
          type="button"
          className="secondary-btn compact"
          onClick={changeCustomer}
        >
          Change customer
        </button>
      </div>
    );
  }

  return (
    <div className="cp" ref={box}>
      <input
        ref={input}
        id="cp-input"
        type="text"
        required
        role="combobox"
        aria-expanded={open}
        aria-controls="cp-list"
        aria-autocomplete="list"
        aria-activedescendant={
          open &&
          (active < matches.length || canRegister)
            ? `cp-opt-${active}`
            : undefined
        }
        autoComplete="off"
        placeholder="Search customer by name, GSTIN or mobile"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(event) => handleTyping(event.target.value)}
        onKeyDown={handleKeyDown}
      />

      {open && (
        <ul
          id="cp-list"
          role="listbox"
          className="cp-list"
        >
          {matches.length === 0 && (
            <li className="cp-empty">
              {customers.length === 0
                ? 'No customers registered yet.'
                : `No customer found for "${query.trim()}".`}
            </li>
          )}

          {matches.map((customer, index) => (
            <li
              key={customer.id}
              id={`cp-opt-${index}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? 'on' : ''}
              onMouseEnter={() => setActive(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pickCustomer(customer)}
            >
              <b>{customer.name}</b>

              <small>
                {[
                  customer.gstNumber || 'No GST number',
                  customer.city,
                  customer.phone,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </li>
          ))}

          {canRegister ? (
            <li
              id={`cp-opt-${registerIndex}`}
              role="option"
              aria-selected={active === registerIndex}
              className={`cp-register ${
                active === registerIndex ? 'on' : ''
              }`}
              onMouseEnter={() => setActive(registerIndex)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleRegister}
            >
              <UserPlus size={20} />

              <span>
                <b>
                  {query.trim()
                    ? `Register "${query.trim()}" as a new customer`
                    : 'Register new customer'}
                </b>

                <small>
                  Not registered? Open the customer registration page.
                </small>
              </span>
            </li>
          ) : (
            <li className="cp-empty">
              Customer not listed? Ask your business owner to register them.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

export function CustomerDetails({
  customer,
}: {
  customer: Row;
}) {
  const items: [string, string][] = [
    ['GST number', customer.gstNumber || 'Unregistered'],
    ['PAN number', customer.pan || '—'],
    ['Contact person', customer.contactPerson || '—'],
    ['Mobile number', customer.phone || '—'],
    ['Email', customer.email || '—'],
    ['City', customer.city || '—'],
    ['State', customer.state || '—'],
    ['Address', formatAddress(customer) || '—'],
  ];

  return (
    <dl className="cp-details">
      {items.map(([label, value]) => (
        <div
          key={label}
          className={label === 'Address' ? 'wide' : ''}
        >
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
