import { partyTypeOf } from '../../services/parties';
import { displayName } from '../../lib/labels';
import { type Row, CURRENCY_FIELDS, NUMERIC_FIELDS, money, SCHEMA, TABLE_COLUMNS, labelOf, isOptional, WIDE_FIELDS, FIELD_PROPS, LOCATION_MODULES, splitLocations, optionsFor } from '../../lib/schema';
import { ctx } from '../../lib/ctx';
import Status from '../../components/Status';
import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Package, Search, Plus, Download, Filter, X, FileSpreadsheet, Lock } from 'lucide-react';
import { type RoleName, getRolePolicy, canPerformAction, isOwnerRole } from '../../rbac/rbac';
import { availableStock } from '../../services/stock';
import PermissionGrid, { roleTemplate } from '../../components/PermissionGrid';
import { hashPassword, phoneKey } from '../../auth/auth';
import { GSTIN_RE, PAN_RE, stateFromGst } from '../../services/partners';
import { initialRecords } from '../../data/mockData';

export default function DataPage({
  title,
  rows,
  allRows,
  siblings,
  role,
  onSave,
  onAddMaster,
  notify,
  planLimit,
}: {
  title: string;
  onAddMaster: (master: 'Categories' | 'Brands', name: string) => string;
  planLimit?: string;
  rows: Row[];
  allRows: Row[];
  siblings: Row[];
  role: RoleName;
  onSave: (r: Row[], message: string) => void;
  notify: (s: string) => void;
}) {
  const policy = getRolePolicy(role);
  const permissionModule = title === 'Quotation / Estimate' ? 'Sales Orders' : title;
  const canCreate = canPerformAction(role, 'create', permissionModule);
  const canEdit = canPerformAction(role, 'edit', permissionModule);
  // Items have only Add and Edit
  const canDelete = title !== 'Products' && canPerformAction(role, 'delete', permissionModule);
  const canStock = title === 'Products' && canPerformAction(role, 'edit', 'Inventory');
  const canExport = canPerformAction(role, 'export', permissionModule);

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [partyTab, setPartyTab] = useState(
    !isOwnerRole(role) && canPerformAction(role, 'view', 'Procurement') && !canPerformAction(role, 'view', 'Sales Orders')
      ? 'Supplier'
      : 'Customer'
  );
  const [brandFilter, setBrandFilter] = useState('');
  const [masterKind, setMasterKind] = useState<'Categories' | 'Brands' | null>(null);
  const [masterName, setMasterName] = useState('');
  const [masterError, setMasterError] = useState('');
  const [unitFilter, setUnitFilter] = useState('');
  const [diameterFilter, setDiameterFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<Row>({});
  const navigate = useNavigate();
  const location = useLocation();
  // Set when the person arrived from Billing to register a customer
  const [returnTo, setReturnTo] = useState<string | null>(null);
  // fields where the person chose "create new" (category, brand or unit)
  const [newFields, setNewFields] = useState<string[]>([]);

  const sample = initialRecords[title]?.[0] ?? rows[0];
  const baseKeys: string[] = SCHEMA[title] ?? (sample
    ? Object.keys(sample).filter(
        (k) => !['id', 'businessId', 'stockApplied', 'ownerEmail', 'actorEmail', 'createdBy', 'salesRep', 'assignedTo'].includes(k)
      )
    : []);
  const keys = LOCATION_MODULES.includes(title) && baseKeys.length ? [...baseKeys.filter((k) => k !== 'location'), 'location'] : baseKeys;
  const baseColumns = TABLE_COLUMNS[title] ?? keys;
  // Customers and suppliers need different figures in the list
  const columns = title !== 'Business Partners' ? baseColumns
    : partyTab === 'Supplier' ? ['name', 'phone', 'gstNumber', 'city', 'purchaseTotal', 'paidTotal', 'status']
    : ['name', 'type', 'phone', 'city', 'creditLimit', 'receivable', 'status'];

  const filtered = rows.filter((r) =>
    JSON.stringify(r).toLowerCase().includes(query.toLowerCase()) &&
    (title !== 'Business Partners' || partyTypeOf(r).includes(partyTab)) &&
    (title !== 'Products' || !categoryFilter || String(r.category || '') === categoryFilter) &&
    (title !== 'Products' || !brandFilter || String(r.brand || '') === brandFilter) &&
    (title !== 'Products' || !diameterFilter || String(r.diameter || '') === diameterFilter) &&
    (title !== 'Products' || !unitFilter || String(r.unit || '') === unitFilter) &&
    (title !== 'Products' || !statusFilter || String(r.status || 'Active') === statusFilter)
  );

  const open = (row?: Row, prefill: Row = {}) => {
    if (row && !canEdit) {
      notify('Your role does not permit editing records');
      return;
    }
    if (!row && !canCreate) {
      notify('Your role does not permit creating records');
      return;
    }
    if (!row && planLimit) return notify(planLimit);
    setEditing(row || null);
    setNewFields([]);
    const defaults = Object.fromEntries(
      formKeys.flatMap((k) => (optionsFor(title, k, role) ? [[k, optionsFor(title, k, role)![0]]] : []))
    );
    // Adding from the Suppliers tab starts as a supplier
    if (title === 'Business Partners' && partyTab === 'Supplier' && !returnTo) defaults.partyType = 'Supplier';
    setForm(row ? { ...row, password: '' } : { ...defaults, ...(title === 'Retailer Visits' ? { date: new Date().toISOString().slice(0, 10) } : {}), ...prefill });
    setModal(true);
  };

  // Closing the form after "Register customer" takes the person back to their invoice
  const closeModal = () => {
    setModal(false);
    setNewFields([]);
    if (returnTo) {
      navigate(returnTo, { state: { returned: true } });
      setReturnTo(null);
    }
  };

  useEffect(() => {
    const s = location.state as { addCustomer?: boolean; returnTo?: string; prefillName?: string } | null;
    if (title !== 'Business Partners' || !s?.addCustomer) return;
    navigate(location.pathname, { replace: true, state: null });
    if (!canCreate) return notify('Your role does not permit creating records');
    setReturnTo(s.returnTo ?? null);
    open(undefined, s.prefillName ? { name: s.prefillName } : {});
  }, [location.state]);

  useEffect(() => {
    const s = location.state as { addCategory?: boolean; returnTo?: string } | null;
    if (title !== 'Categories' || !s?.addCategory) return;
    navigate(location.pathname, { replace: true, state: null });
    if (!canCreate) return notify('Your role does not permit creating categories');
    setReturnTo(s.returnTo ?? '/products');
    open();
  }, [location.state]);

  const normalizeFieldValue = (key: string, val: any) => {
    if (NUMERIC_FIELDS.has(key) && String(val).trim() !== '') {
      const parsed = Number(val);
      return Number.isNaN(parsed) ? val : parsed;
    }
    return val;
  };

  const submit = async () => {
    if (!editing && planLimit) return notify(planLimit);
    if (!Object.values(form).some((v) => String(v ?? '').trim())) {
      notify('Please enter record details');
      return;
    }

    if (SCHEMA[title]?.includes('name') && !String(form.name ?? '').trim()) {
      notify('Name is required');
      return;
    }
    if (LOCATION_MODULES.includes(title) && !ctx.locationOptions.includes(form.location))
      return notify('A valid shop or godown is required');
    if ((title === 'Shops' || title === 'Godowns') && allRows.some((r) => r.id !== editing?.id && rows.some((o) => o.id === r.id) && String(r.name).toLowerCase() === String(form.name ?? '').trim().toLowerCase()))
      return notify('This name already exists');
    if (title === 'Categories') {
      form.name = String(form.name || '').trim();
      if (!form.name) return notify('Category name is required');
      if (rows.some((r) => r.id !== editing?.id && String(r.name || '').trim().toLowerCase() === form.name.toLowerCase()))
        return notify('This category already exists');
    }
    if (title === 'Products') {
      const productName = String(form.name || '').trim().toLowerCase();
      const productCode = String(form.code || '').trim().toLowerCase();
      if (!productName) return notify('Product name is required');
      for (const [field, available] of [['category', ctx.productCategoryOptions], ['brand', ctx.productBrandOptions], ['unit', ctx.productUnitOptions]] as Array<[string, string[]]>) {
        const typed = String(form[field] || '').trim();
        const existing = available.find((value) => value.toLowerCase() === typed.toLowerCase());
        if (typed) form[field] = existing || typed;
      }
      if (rows.some((r) => r.id !== editing?.id && String(r.name || '').trim().toLowerCase() === productName)) return notify('This product already exists');
      if (productCode && rows.some((r) => r.id !== editing?.id && String(r.code || '').trim().toLowerCase() === productCode)) return notify('This product code already exists');
    }
    if (canStock) {
      if (!editing && !form.stockLocation) return notify('Select a shop or godown');
      if (form.stockLocation && !(String(form.stockQty ?? '').trim() !== '' && Number(form.stockQty) >= 0))
        return notify('Enter a valid quantity');
    }
    if (title === 'Sales Orders' || title === 'Procurement') {
      form.total = Math.round((Number(form.quantity) || 0) * (Number(form.rate) || 0) * 100) / 100;
    }
    if (title === 'Sales Orders') {
      const quantity = Number(form.quantity) || 0;
      const returned =
        editing?.stockApplied && editing.location === form.location && editing.product === form.product ? Number(editing.quantity) || 0 : 0;
      const available = availableStock(ctx.businessStock, form.location, form.product) + returned;
      if (!ctx.customerOptions.includes(form.retailer)) return notify('A valid customer is required. Add one in Customers');
      if (form.status !== 'Cancelled' && !(quantity > 0 && quantity <= available))
        return notify(`Enter a valid quantity. Only ${available} in stock at this location`);
    }
    if (title === 'Procurement') {
      if (!ctx.supplierOptions.includes(form.supplier)) return notify('A valid supplier is required. Add one with type Supplier');
      if (!(Number(form.quantity) > 0)) return notify('Enter a valid quantity');
      if (editing?.stockApplied) {
        const stays = form.status === 'Received' && form.location === editing.location && form.product === editing.product;
        const removed = Number(editing.quantity) - (stays ? Number(form.quantity) : 0);
        if (removed > availableStock(ctx.businessStock, editing.location, editing.product))
          return notify('A valid change is not possible: this stock is already sold or moved');
      }
    }
    if (title === 'Business Partners') {
      const gst = String(form.gstNumber ?? '').trim().toUpperCase();
      const pan = String(form.pan ?? '').trim().toUpperCase();
      if (gst && !GSTIN_RE.test(gst)) return notify('Enter a valid 15 character GST number');
      if (pan && !PAN_RE.test(pan)) return notify('Enter a valid 10 character PAN number');
      if (form.phone && String(form.phone).replace(/\D/g, '').length < 10) return notify('Enter a valid mobile number');
      if (form.pincode && !/^\d{6}$/.test(String(form.pincode).trim())) return notify('Enter a valid 6 digit pincode');
      if (gst && siblings.some((r) => r.id !== editing?.id && String(r.gstNumber ?? '').toUpperCase() === gst))
        return notify('This GST number is already registered for another customer');
    }
    let passwordHash = editing?.passwordHash;
    if (title === 'User Management') {
      const email = String(form.email ?? '').trim().toLowerCase();
      const phone = phoneKey(form.phone);
      const others = allRows.filter((r) => r.id !== editing?.id);
      if (phone.length !== 10) return notify('A valid 10 digit mobile number is required for sign in');
      if (email && others.some((r) => String(r.email ?? '').toLowerCase() === email)) return notify('This email is already registered');
      if (phone && others.some((r) => phoneKey(r.phone) === phone)) return notify('This mobile number is already registered');
      if (form.password && String(form.password).length < 8) return notify('A valid password needs 8 characters');
      if (form.password) passwordHash = await hashPassword(String(form.password));
      if (!passwordHash) return notify('Password is required');
    }

    const normalized: Row = title === 'Business Partners' && !editing ? { creditLimit: 0, outstanding: 0 } : {};
    for (const [k, v] of Object.entries(form)) {
      normalized[k] = normalizeFieldValue(k, v);
    }
    if (title === 'Business Partners') {
      for (const k of ['name', 'contactPerson', 'phone', 'email', 'address', 'city', 'pincode']) normalized[k] = String(normalized[k] ?? '').trim();
      normalized.gstNumber = String(normalized.gstNumber ?? '').trim().toUpperCase();
      normalized.pan = String(normalized.pan ?? '').trim().toUpperCase();
      normalized.creditLimit = Number(normalized.creditLimit) || 0;
      normalized.outstanding = Number(normalized.outstanding) || 0;
    }
    const newId = Math.max(0, ...allRows.map((r) => Number(r.id) || 0)) + 1;

    const ownershipStamp = editing
      ? {}
      : {
          ownerEmail: policy.email,
          createdBy: policy.employeeName,
        };

    const next = editing
      ? rows.map((r) => (r.id === editing.id ? { ...normalized, id: editing.id } : r))
      : [
          ...rows,
          {
            ...ownershipStamp,
            ...normalized,
            id: newId,
          },
        ];

    if (title === 'User Management') {
      // store only the hash, never the typed password
      next.forEach((r) => delete r.password);
      const saved = editing ? next.find((r) => r.id === editing.id) : next.find((r) => !rows.some((o) => o.id === r.id));
      if (saved) {
        saved.passwordHash = passwordHash;
        saved.role = role === 'Super Admin' ? 'Owner' : 'Staff';
        saved.permissions = form.permissions ?? roleTemplate(saved.role);
        saved.ownRecordsOnly = Boolean(form.ownRecordsOnly);
      }
    }
    if (title === 'Sales Orders' || title === 'Procurement') {
      const bill = editing ? next.find((r) => r.id === editing.id) : next.find((r) => !rows.some((o) => o.id === r.id));
      if (bill) bill.total = form.total;
    }
    onSave(next, `${title}: record ${editing ? 'updated' : 'added'} successfully`);
    setModal(false);
    setNewFields([]);
    if (returnTo && !editing) {
      navigate(returnTo, { state: { returned: true, selectCustomerId: newId } });
      setReturnTo(null);
    }
  };

  const [doomed, setDoomed] = useState<Row | null>(null);
  const remove = (row: Row) => {
    if (!canDelete) return notify('Your role does not permit deleting records');
    setDoomed(row);
  };
  const confirmRemove = () => {
    onSave(rows.filter((r) => r.id !== doomed!.id), `${title}: record deleted successfully`);
    setDoomed(null);
  };

  const exportCsv = () => {
    if (!canExport) {
      notify('Your role does not permit data exports');
      return;
    }
    const csv = [
      keys.join(','),
      ...filtered.map((r) => keys.map((k) => JSON.stringify(r[k] ?? '')).join(',')),
    ].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replaceAll(' ', '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('CSV export downloaded');
  };

  const reportTitle = title.includes('Report') || title === 'Management Analytics';
  const formKeys = [...(keys.length ? keys : ['name', 'description', 'status']), ...(title === 'User Management' ? ['password'] : [])].filter(
    (k) => k !== 'total' && (isOwnerRole(role) || canPerformAction(role, 'edit', 'Credit Management') || !['creditLimit', 'outstanding'].includes(k))
  );
  const hasActionCol = canEdit || canDelete;

  const masterLabel = masterKind === 'Categories' ? 'category' : 'brand';
  const masterList = masterKind === 'Categories' ? ctx.productCategoryOptions : ctx.productBrandOptions;

  return (
    <>
      {masterKind && (
        <div className="modal-backdrop fx" onClick={() => setMasterKind(null)}>
          <form
            className="fx-drawer sa-small"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const error = onAddMaster(masterKind, masterName);
              setMasterError(error);
              if (!error) setMasterName('');
            }}
          >
            <div className="fx-head">
              <div><h2>Add {masterLabel}</h2><p>It will appear in the product form and the filters.</p></div>
              <button type="button" onClick={() => setMasterKind(null)}>Close</button>
            </div>
            <div className="fx-grid">
              <label className="wide">
                <span>{masterLabel[0].toUpperCase() + masterLabel.slice(1)} name<i className="req"> *</i></span>
                <input autoFocus required value={masterName} onChange={(e) => { setMasterName(e.target.value); setMasterError(''); }} placeholder={masterKind === 'Categories' ? 'e.g. Cement' : 'e.g. Ultratech'} />
                {masterError && <small style={{ color: 'var(--color-danger)' }}>{masterError}</small>}
              </label>
              <p className="wide">Saved {masterLabel === 'category' ? 'categories' : 'brands'}: {masterList.length ? masterList.join(', ') : 'none yet'}</p>
            </div>
            <div className="fx-foot"><button type="submit" className="primary-btn">Add {masterLabel}</button></div>
          </form>
        </div>
      )}
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE / {role.toUpperCase()}</div>
          <h1>{displayName(title)}</h1>
          <p>{title === 'Products' ? 'Add products, choose or create a category, and filter the list by category, brand, unit or status.' : `Manage and monitor ${title.toLowerCase()} within your permitted scope.`}</p>
        </div>
        <div className="heading-actions">
          <span className="scope-badge">Scope: {policy.dataScope}</span>
          {!canCreate && !canEdit && (
            <span className="readonly-badge">
              <Lock size={12} /> Read-only view
            </span>
          )}
          {reportTitle && canExport && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => notify('PDF export can be connected to the reporting API')}
            >
              <Download size={16} /> Export PDF
            </button>
          )}
          {canCreate && title === 'Products' && (
            <>
              <button type="button" className="secondary-btn" onClick={() => { setMasterKind('Categories'); setMasterName(''); setMasterError(''); }}><Plus size={16} /> Add Category</button>
              <button type="button" className="secondary-btn" onClick={() => { setMasterKind('Brands'); setMasterName(''); setMasterError(''); }}><Plus size={16} /> Add Brand</button>
            </>
          )}
          {canCreate && planLimit && <span className="readonly-badge">{planLimit}</span>}
          {canCreate && (
            <button type="button" className="primary-btn" disabled={!!planLimit} title={planLimit} onClick={() => open()}>
              <Plus size={17} /> {title === 'Inventory' ? 'Create Item' : title === 'Products' ? 'Add Item' : title === 'User Management' ? 'Add Staff' : title === 'Quotation / Estimate' ? 'Create Quotation' : title === 'Business Partners' ? `Add ${partyTab}` : `Add ${title.replace(/s$/, '').replace('Management', 'entry')}`}
            </button>
          )}
        </div>
      </div>

      <div className="summary-strip">
        <div>
          <span>Records</span>
          <b>{rows.length}</b>
        </div>
        <div>
          <span>Showing</span>
          <b>{filtered.length}</b>
        </div>
        <div>
          <span>Data scope</span>
          <b>{policy.dataScope.toUpperCase()}</b>
        </div>
      </div>

      {title === 'Business Partners' && (
        <div className="row-actions" style={{ marginBottom: 12 }}>
          {['Customer', 'Supplier'].map((tab) => (
            <button type="button" key={tab} className={partyTab === tab ? 'primary-btn' : 'secondary-btn'} onClick={() => setPartyTab(tab)}>
              {tab}s ({rows.filter((r) => partyTypeOf(r).includes(tab)).length})
            </button>
          ))}
        </div>
      )}

      <div className="panel data-panel">
        <div className="table-toolbar">
          <div className="table-search">
            <Search size={16} />
            <input
              placeholder={title === 'Products' ? 'Search products by name, code, category or brand...' : `Search ${title.toLowerCase()}...`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {title === 'Products' ? (
            <>
              <select className="secondary-btn compact" aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="">All categories</option>
                {ctx.productCategoryOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <select className="secondary-btn compact" aria-label="Filter by brand" value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)}>
                <option value="">All brands</option>
                {ctx.productBrandOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <select className="secondary-btn compact" aria-label="Filter by diameter" value={diameterFilter} onChange={(e) => setDiameterFilter(e.target.value)}>
                <option value="">All diameters</option>
                {[...new Set(rows.map((r) => String(r.diameter || '')).filter(Boolean))].sort((x, y) => parseFloat(x) - parseFloat(y)).map((d) => <option key={d} value={d}>{d} mm</option>)}
              </select>
              <select className="secondary-btn compact" aria-label="Filter by unit" value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)}>
                <option value="">All units</option>
                {ctx.productUnitOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <select className="secondary-btn compact" aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All status</option>
                <option>Active</option>
                <option>Inactive</option>
              </select>
              {(categoryFilter || brandFilter || unitFilter || diameterFilter || statusFilter || query) && (
                <button type="button" className="secondary-btn compact" onClick={() => { setCategoryFilter(''); setBrandFilter(''); setUnitFilter(''); setDiameterFilter(''); setStatusFilter(''); setQuery(''); }}>Clear</button>
              )}
              <span className="scope-badge">{filtered.length} of {rows.length} products</span>
            </>
          ) : (
            <button type="button" className="secondary-btn compact" onClick={() => notify('Filters are available through search; advanced filters can be added per workflow')}>
              <Filter size={15} /> Filter
            </button>
          )}
          {canExport && (
            <button
              type="button"
              className="secondary-btn compact"
              onClick={exportCsv}
            >
              <FileSpreadsheet size={15} /> Export
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map((k) => (
                  <th key={k}>{labelOf(title, k).toUpperCase()}</th>
                ))}
                {hasActionCol && <th>ACTIONS</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  {columns.map((k) => (
                    <td key={k}>
                      {k.toLowerCase() === 'status' ? (
                        <Status value={String(row[k])} />
                      ) : CURRENCY_FIELDS.has(k) ? (
                        money(Number(row[k]))
                      ) : (
                        String(row[k] ?? '—')
                      )}
                    </td>
                  ))}
                  {hasActionCol && (
                    <td>
                      <div className="row-actions">
                        {canEdit && !row.billId && !row.transportId && (
                          <button type="button" onClick={() => open(row)}>
                            Edit
                          </button>
                        )}
                        {canDelete && !row.billId && !row.transportId && (
                          <button
                            type="button"
                            className="delete-action"
                            onClick={() => remove(row)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="empty-state">
              <Package size={25} />
              <b>No records found</b>
              <span>Try another search or add a new record if permitted.</span>
            </div>
          )}
        </div>

        <div className="table-foot">
          Showing {filtered.length} of {rows.length} records{' '}
          <span>Scoped to {policy.employeeName} ({role})</span>
        </div>
      </div>

      {modal && (
        <div className="modal-backdrop fx" onClick={closeModal} onKeyDown={(e) => e.key === 'Escape' && closeModal()}>
          <form className="fx-drawer" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <div className="fx-head">
              <div>
                <h2>{returnTo ? 'Register customer' : `${editing ? 'Edit' : 'Add'} ${title === 'User Management' ? 'staff' : title === 'Products' ? 'item' : title === 'Business Partners' ? partyTab : title}`}</h2>
                <p>{returnTo ? 'Save to return to your invoice with this customer selected. ' : ''}Fields marked * are required.</p>
              </div>
              <button type="button" aria-label="Close" onClick={closeModal}><X /></button>
            </div>
            <div className="fx-bar" style={{ width: `${(100 * formKeys.filter((k) => String(form[k] ?? '') !== '').length) / formKeys.length}%` }} />
            <div className="fx-grid">
              {formKeys.filter((k) => !(title === 'Business Partners' && form.partyType === 'Supplier' && ['creditLimit', 'outstanding', 'type'].includes(k))).map((k, i) => {
                const options = optionsFor(title, k, role);
                const required = !isOptional(title, k) && !(k === 'password' && editing);
                const set = (v: string) => {
                  let extra: Row = {};
                  if (title === 'Business Partners' && (k === 'gstNumber' || k === 'pan')) {
                    v = v.toUpperCase();
                    // The first two digits of a GST number identify the state
                    if (k === 'gstNumber' && stateFromGst(v)) extra = { state: stateFromGst(v) };
                  }
                  setForm({ ...form, [k]: v, ...extra, ...(k === 'role' ? { permissions: undefined } : {}) });
                };
                if (k === 'locations' && title === 'User Management') return null;
                if (k === 'locations') {
                  const chosen = splitLocations(form[k]);
                  return (
                    <fieldset key={k}>
                      <legend>Shops and godowns</legend>
                      {ctx.locationOptions.length === 0 && <p>Add a shop or godown first.</p>}
                      {ctx.locationOptions.map((o) => (
                        <label key={o}>
                          <input type="checkbox" checked={chosen.includes(o)}
                            onChange={(e) => set((e.target.checked ? [...chosen, o] : chosen.filter((c) => c !== o)).join(' | '))} />
                          {o}
                        </label>
                      ))}
                    </fieldset>
                  );
                }
                return (
                  <label key={k} className={WIDE_FIELDS.includes(k) && title === 'Business Partners' ? 'wide' : ''}>
                    <span>{labelOf(title, k)}{required && <i className="req"> *</i>}</span>
                    {options ? (
                      <>
                        {(() => {
                          // A category, brand or unit typed as new keeps its own box, so several can be new in one product
                          const typedNew = title === 'Products' && newFields.includes(k);
                          return (
                            <>
                              <select required={required && !typedNew} value={typedNew ? '__ADD_NEW__' : form[k] ?? ''} onChange={(e) => {
                                if (title === 'Products' && e.target.value === '__ADD_NEW__') {
                                  setNewFields((all) => [...all.filter((f) => f !== k), k]); setForm((current) => ({ ...current, [k]: '' }));
                                } else { setNewFields((all) => all.filter((f) => f !== k)); set(e.target.value); }
                              }}>
                                {options.map((o) => <option key={o} value={o}>{o === '__ADD_NEW__' ? (title === 'Products' && k === 'category' ? '+ Create new category' : '+ Add new...') : o || `Select ${labelOf(title, k).toLowerCase()}`}</option>)}
                              </select>
                              {typedNew && (
                                <input required style={{ marginTop: 8, width: '100%' }} autoFocus placeholder={`Enter new ${labelOf(title, k).toLowerCase()}`} value={form[k] ?? ''} onChange={(e) => setForm((current) => ({ ...current, [k]: e.target.value }))} />
                              )}
                            </>
                          );
                        })()}
                      </>
                    ) : (
                      <input required={required} autoFocus={i === 0} value={form[k] ?? ''} onChange={(e) => set(e.target.value)}
                        type={k === 'password' ? 'password' : NUMERIC_FIELDS.has(k) ? 'number' : k === 'date' || k === 'nextVisit' ? 'date' : k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'text'}
                        step="any" min={0} {...((title === 'Business Partners' || title === 'Inventory') ? FIELD_PROPS[k] : {})} />
                    )}
                  </label>
                );
              })}
              {canStock && (
                <>
                  <label>
                    <span>Shop / godown{!editing && <i className="req"> *</i>}</span>
                    <select required={!editing} value={form.stockLocation ?? ''} onChange={(e) => {
                      const stockLocation = e.target.value;
                      const name = String(editing?.name ?? '').toLowerCase();
                      const quantity = ctx.businessStock
                        .filter((s) => s.location === stockLocation && String(s.product).toLowerCase() === name)
                        .reduce((n, s) => n + (Number(s.quantity) || 0), 0);
                      setForm({ ...form, stockLocation, stockQty: editing && stockLocation ? quantity : form.stockQty });
                    }}>
                      <option value="">{ctx.locationOptions.length ? 'Select location' : 'Add a shop or godown first'}</option>
                      {ctx.locationOptions.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>Quantity{!editing && <i className="req"> *</i>}</span>
                    <input type="number" min={0} step="any" required={!editing || !!form.stockLocation} value={form.stockQty ?? ''}
                      onChange={(e) => setForm({ ...form, stockQty: e.target.value })} />
                  </label>
                </>
              )}
              {title === 'User Management' && (
                <PermissionGrid
                  value={form.permissions ?? roleTemplate(String(form.role))}
                  onChange={(permissions) => setForm({ ...form, permissions })}
                  locations={ctx.locationOptions.map((value) => ({
                    value,
                    label: value.replace(/^(Shop|Godown): /, ''),
                    type: value.startsWith('Godown: ') ? ('Godown' as const) : ('Shop' as const),
                  }))}
                  selectedLocations={splitLocations(form.locations)}
                  onLocationsChange={(locations) => setForm({ ...form, locations: locations.join(' | ') })}
                  ownRecordsOnly={Boolean(form.ownRecordsOnly)}
                  onOwnRecordsOnlyChange={(ownRecordsOnly) => setForm({ ...form, ownRecordsOnly })}
                />
              )}
            </div>
            <div className="fx-foot">
              <button type="button" className="secondary-btn" onClick={closeModal}>Cancel</button>
              <button type="submit" className="primary-btn">{editing ? 'Save changes' : returnTo ? 'Save and return to invoice' : 'Add record'}</button>
            </div>
          </form>
        </div>
      )}
      {doomed && (
        <div className="modal-backdrop fx" onClick={() => setDoomed(null)}>
          <div className="fx-confirm" role="alertdialog" onClick={(e) => e.stopPropagation()}>
            <h3>Delete this record?</h3>
            <p>This cannot be undone.</p>
            <div>
              <button type="button" className="secondary-btn" autoFocus onClick={() => setDoomed(null)}>Cancel</button>
              <button type="button" className="primary-btn" onClick={confirmRemove}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}