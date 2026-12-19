import CreditNotesPage from './pages/admin/CreditNotesPage';
import { migrateCreditNotes } from './services/creditNotes';
import PaymentsPage from './pages/admin/PaymentsPage';
import PartiesPage from './pages/admin/PartiesPage';
import { withBalances, asCustomers } from './services/ledger';
import LocationsPage from './pages/admin/LocationsPage';
import { normalizeParties, isCustomer, isSupplier } from './services/parties';
import PurchaseBills from './pages/admin/PurchaseBills';
import { type Row, LOCATION_MODULES, splitLocations, scopeRowsForRole } from './lib/schema';
import { ctx } from './lib/ctx';
import AccessDenied from './components/AccessDenied';
import Dashboard from './pages/staff/StaffDashboard';
import ProfilePage from './pages/common/ProfilePage';
import DataPage from './pages/common/DataPage';
import ReportPage from './pages/common/ReportPage';
import SettingsPage from './pages/common/SettingsPage';
import CreditPage from './pages/common/CreditPage';
import LogisticsPage from './pages/common/LogisticsPage';
import InventoryTools from './components/InventoryTools';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { portal, portalOf } from './auth/portal';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  type RoleName,
  getRolePolicy,
  canAccessRoute,
  canPerformAction,
  setCurrentUser,
  clearCurrentUser,
  isOwnerRole,
  normalizeRole,
} from './rbac/rbac';
import Sidebar from './components/layout/Sidebar';
import Topbar from './components/layout/Topbar';
import Login from './pages/Login';
import { convertQuote } from './services/quotation';
import StockTransfer from './pages/admin/StockTransfer';
import StockRequests from './pages/admin/StockRequests';
import { applyBills, applyPurchases } from './services/stock';
import Billing from './pages/admin/Billing';
import { addMissingItems, withStock, syncStock, setStock } from './services/items';
import AdminInsights from './pages/admin/AdminInsights';
import MyProfile from './pages/admin/MyProfile';
import SuperAdmin from './pages/superadmin/SuperAdmin';
import { findSession, type UserRecord } from './auth/auth';
import { navGroups, initialRecords } from './data/mockData';
import { seedThreeMonths } from './data/demoSeed';
function migrateUsers(users: Row[]): Row[] {
  return users.map((u) => ({
    ...u,
    role: normalizeRole(String(u.role || 'Staff')),
  }));
}

function App() {
  const [logged, setLogged] = useState(() => localStorage.getItem('alq_logged') === 'yes');
  const [role, setRole] = useState<RoleName>(
    () => normalizeRole(localStorage.getItem('alq_role') || 'Owner')
  );
  const [dark, setDark] = useState(() => localStorage.getItem('alq_theme') === 'dark');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [expandedNavGroup, setExpandedNavGroup] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState(() => localStorage.getItem('alq_email') || '');
  const [records, setRecords] = useState<Record<string, Row[]>>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('alq_records') || '{}');
      const merged = { ...initialRecords, ...stored };
      const legacyRates = merged['Pricing Management'] || [];
      merged.Products = (merged.Products || []).map((product: Row) => {
        const legacy = legacyRates.find(
          (rate: Row) =>
            String(rate.product).toLowerCase() === String(product.name).toLowerCase() &&
            (!rate.brand || !product.brand || String(rate.brand).toLowerCase() === String(product.brand).toLowerCase())
        );
        return legacy
          ? { ...product, rate: product.rate ?? legacy.rate }
          : product;
      });
      merged['User Management'] = migrateUsers(merged['User Management'] || []);
      return migrateCreditNotes(normalizeParties(addMissingItems(merged)));
    } catch {
      return migrateCreditNotes(normalizeParties(addMissingItems(initialRecords)));
    }
  });
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);

  const account = useMemo(
    () => findSession((records['User Management'] || []) as UserRecord[], sessionId),
    [records, sessionId]
  );

  setCurrentUser(account);
  useEffect(() => () => clearCurrentUser(), []);
  if (logged && !account) {
    localStorage.removeItem('alq_logged');
    setLogged(false);
  } else if (account && account.role !== role) {
    setRole(account.role);
  }

  const location = useLocation();
  const navigate = useNavigate();
  const policy = getRolePolicy(role);

  useEffect(() => {
    if (['/units', '/brands', '/pricing', '/categories', '/inventory'].includes(location.pathname)) {
      navigate('/products', { replace: true });
    }
    if (location.pathname === '/permissions') {
      navigate('/users', { replace: true });
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    const activeGroup = navGroups.find((group) =>
      group.items.some(([, path]) => path === location.pathname)
    );
    if (activeGroup) setExpandedNavGroup(activeGroup.title);
  }, [location.pathname]);

  useEffect(() => {
    localStorage.setItem('alq_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    localStorage.setItem('alq_role', role);
  }, [role]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    // Send the person to the workspace their account belongs to
    if (logged && account && portalOf(account.role) !== portal) {
      window.location.replace(`/${portalOf(account.role)}${portal ? '' : location.pathname}`);
    }
  }, [logged, account?.role]);

  const signedInHere = logged && !!account && (!portal || portalOf(account.role) === portal);

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  };

  const save = (data: Record<string, Row[]>) => {
    const next = addMissingItems(data);
    setRecords(next);
    localStorage.setItem('alq_records', JSON.stringify(next));
  };

  const logout = () => {
    localStorage.removeItem('alq_logged');
    setLogged(false);
    navigate('/login');
  };

  const routeEntry = navGroups.flatMap((g) => g.items).find((i) => i[1] === location.pathname);
  const title = routeEntry?.[0] || 'Dashboard';
  const currentPath = routeEntry?.[1] || '/';
  const permittedNavGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(([, path]) => canAccessRoute(role, path)),
    }))
    .filter((group) => group.items.length > 0);

  const menu = permittedNavGroups;
  const hasRouteAccess = canAccessRoute(role, currentPath);

  const signedIn = (records['User Management'] || []).find(
    (u) => String(u.id) === localStorage.getItem('alq_email')
  );
  const owner = isOwnerRole(signedIn?.role);
  const businessId = owner
    ? signedIn?.id
    : (records['User Management'] || []).find(
        (u) => isOwnerRole(u.role) && (u.email || u.phone) === signedIn?.ownerEmail
      )?.id;

  const allLocations = (['Shops', 'Godowns'] as const).flatMap((k) =>
    (records[k] || []).filter((r) => r.businessId === businessId).map((r) => `${k.slice(0, -1)}: ${r.name}`)
  );
  ctx.locationOptions = owner ? allLocations : splitLocations(signedIn?.locations);
  ctx.businessStock = (records.Inventory || []).filter((r) => r.businessId === businessId);
  ctx.productCategoryOptions = [
    ...new Set(
      [
        ...(records.Categories || [])
          .filter((r) => (!r.businessId || r.businessId === businessId) && r.status !== 'Inactive')
          .map((r) => String(r.name || '').trim()),
        ...(records.Products || [])
          .filter((r) => !r.businessId || r.businessId === businessId)
          .map((r) => String(r.category || '').trim()),
      ].filter(Boolean)
    ),
  ].sort((a, b) => a.localeCompare(b));
  ctx.productBrandOptions = [
    ...new Set(
      [
        ...(records.Brands || [])
          .filter((r) => !r.businessId || r.businessId === businessId)
          .map((r) => String(r.name || '').trim()),
        ...(records.Products || [])
          .filter((r) => !r.businessId || r.businessId === businessId)
          .map((r) => String(r.brand || '').trim()),
      ].filter(Boolean)
    ),
  ];
  ctx.productUnitOptions = [
    ...new Set(
      [
        ...(records['Units of Measure'] || [])
          .filter((r) => !r.businessId || r.businessId === businessId)
          .map((r) => String(r.name || '').trim()),
        ...(records.Products || [])
          .filter((r) => !r.businessId || r.businessId === businessId)
          .map((r) => String(r.unit || '').trim()),
      ].filter(Boolean)
    ),
  ];
  ctx.customerOptions = (records['Business Partners'] || [])
    .filter((r) => r.businessId === businessId && isCustomer(r))
    .map((r) => String(r.name));
  ctx.supplierOptions = (records['Business Partners'] || [])
    .filter((r) => r.businessId === businessId && isSupplier(r))
    .map((r) => String(r.name));

  const view: Record<string, Row[]> = Object.fromEntries(
    Object.entries(records).map(([k, list]) => [
      k,
      k === 'User Management'
        ? list
        : k === 'Stock Requests'
          // a request belongs to the location that asks and the location that supplies
          ? list.filter((r) => r.businessId === businessId && (owner || ctx.locationOptions.includes(r.from) || ctx.locationOptions.includes(r.to)))
        : list.filter(
            (r) =>
              r.businessId === businessId &&
              (owner || !LOCATION_MODULES.includes(k) || !r.location || ctx.locationOptions.includes(r.location))
          ),
    ])
  );
  const balances = withBalances(records, businessId);
  const myStaff = (records['User Management'] || []).filter(
    (u) => u.ownerEmail && u.ownerEmail === (signedIn?.email || signedIn?.phone)
  );
  const scopedPageRecords = scopeRowsForRole(
    title === 'Categories'
      ? (records.Categories || []).filter((r) => !r.businessId || r.businessId === businessId)
      : view[title] || [],
    role
  );
  const dashboard = currentPath === '/';

  const users = records['User Management'] || [];
  const me = users.find((u) => String(u.id) === localStorage.getItem('alq_email'));
  if (signedInHere && me?.role === 'Super Admin') {
    return (
      <div data-theme={dark ? 'dark' : 'light'}>
        <SuperAdmin
          users={users as UserRecord[]}
          me={me as UserRecord}
          save={(next) => {
            const all = { ...records, 'User Management': next };
            setRecords(all);
            localStorage.setItem('alq_records', JSON.stringify(all));
          }}
          logout={() => {
            localStorage.removeItem('alq_logged');
            localStorage.removeItem('alq_email');
            setLogged(false);
          }}
        />
      </div>
    );
  }

  return (
    <div data-theme={dark ? 'dark' : 'light'} className="app-shell">
      {!signedInHere ? (
        <Login
          users={(records['User Management'] || []) as UserRecord[]}
          onSetup={(user) => {
            const next = { ...records, 'User Management': [user] };
            setRecords(next);
            localStorage.setItem('alq_records', JSON.stringify(next));
          }}
          onLogin={(r, email) => {
            const normalized = normalizeRole(r);
            localStorage.setItem('alq_email', email);
            setSessionId(email);
            setRole(normalized);
            localStorage.setItem('alq_role', normalized);
            localStorage.setItem('alq_logged', 'yes');
            setLogged(true);
            navigate('/');
          }}
        />
      ) : (
        <>
          <Sidebar
            menu={menu}
            pathname={location.pathname}
            collapsed={collapsed}
            setCollapsed={setCollapsed}
            mobileMenu={mobileMenu}
            setMobileMenu={setMobileMenu}
            expandedNavGroup={expandedNavGroup}
            setExpandedNavGroup={setExpandedNavGroup}
            navigate={navigate}
            policy={policy}
          />

          <main className={`main-area ${collapsed ? 'wide' : ''}`}>
            <Topbar
              title={title}
              role={role}
              employeeName={policy.employeeName}
              dark={dark}
              setDark={setDark}
              collapsed={collapsed}
              setCollapsed={setCollapsed}
              setMobileMenu={setMobileMenu}
              records={view}
              partners={asCustomers(balances)}
              locations={owner ? null : ctx.locationOptions}
              navigate={navigate}
              logout={logout}
            />

            <div className="content">
              {!hasRouteAccess ? (
                <AccessDenied role={role} path={currentPath} onBack={() => navigate('/')} />
              ) : dashboard ? (
                owner ? (
                  <AdminInsights
                    title="Dashboard"
                    data={{ ...view, 'Business Partners': asCustomers(balances) }}
                    staff={myStaff}
                    business={signedIn?.businessName || signedIn?.name}
                  />
                ) : (
                  <Dashboard records={view} navigate={navigate} role={role} />
                )
              ) : title === 'Shops' || title === 'Godowns' ? (
                <LocationsPage
                  key={title}
                  kind={title}
                  records={records}
                  businessId={businessId}
                  ownerEmail={String(signedIn?.email || signedIn?.phone || '')}
                  createdBy={String(signedIn?.name || '')}
                  save={save}
                  notify={notify}
                />
              ) : title === 'Stock Requests' ? (
                <StockRequests
                  requests={view['Stock Requests'] || []}
                  inventory={(records.Inventory || []).filter((r) => r.businessId === businessId)}
                  mine={ctx.locationOptions}
                  all={allLocations}
                  owner={owner}
                  canCreate={canPerformAction(role, 'create', 'Stock Requests')}
                  canHandle={canPerformAction(role, 'edit', 'Stock Requests')}
                  createdBy={String(signedIn?.name || '')}
                  notify={notify}
                  onSave={(next) =>
                    save({
                      ...records,
                      'Stock Requests': [
                        ...(records['Stock Requests'] || []).filter((r) => r.businessId !== businessId || !next.some((n) => n.id === r.id)),
                        ...next.map((r) => ({ ...r, businessId })),
                      ],
                    })
                  }
                  onSend={(inventory, next, transfer) =>
                    save({
                      ...records,
                      Inventory: [...(records.Inventory || []).filter((r) => r.businessId !== businessId), ...inventory],
                      'Stock Requests': [
                        ...(records['Stock Requests'] || []).filter((r) => r.businessId !== businessId || !next.some((n) => n.id === r.id)),
                        ...next.map((r) => ({ ...r, businessId })),
                      ],
                      'Stock Transfers': [...(records['Stock Transfers'] || []), { ...transfer, businessId }],
                    })
                  }
                />
              ) : title === 'Stock Transfers' ? (
                <StockTransfer
                      inventory={(records.Inventory || []).filter((r) => r.businessId === businessId)}
                      history={view['Stock Transfers'] || []}
                      mine={ctx.locationOptions}
                      all={allLocations}
                      canCreate={canPerformAction(role, 'create', 'Stock Transfers')}
                      createdBy={String(signedIn?.name || '')}
                      notify={notify}
                      onTransfer={(inventory, entry) =>
                        save({
                          ...records,
                          Inventory: [...(records.Inventory || []).filter((r) => r.businessId !== businessId), ...inventory],
                          'Stock Transfers': [...(records['Stock Transfers'] || []), { ...entry, businessId }],
                        })
                      }
                    />
              ) : title === 'Credit Notes' ? (
                <CreditNotesPage
                  records={records}
                  businessId={businessId}
                  locations={ctx.locationOptions}
                  shops={(records.Shops || []).filter((r) => r.businessId === businessId)}
                  business={(records['User Management'] || []).find((u) => u.id === businessId)?.businessName || ''}
                  canCreate={canPerformAction(role, 'create', 'Credit Notes')}
                  createdBy={String(signedIn?.name || '')}
                  save={save}
                  notify={notify}
                />
              ) : title === 'Payments' ? (
                <PaymentsPage
                  records={records}
                  businessId={businessId}
                  locations={ctx.locationOptions}
                  createdBy={String(signedIn?.name || '')}
                  canCreate={canPerformAction(role, 'create', 'Payments')}
                  canDelete={canPerformAction(role, 'delete', 'Payments')}
                  save={save}
                  notify={notify}
                />
              ) : title === 'Credit Management' ? (
                <CreditPage
                  records={records}
                  businessId={businessId}
                  canEdit={canPerformAction(role, 'edit', 'Credit Management') || canPerformAction(role, 'edit', 'Business Partners')}
                  canPay={canPerformAction(role, 'create', 'Payments')}
                  save={save}
                  notify={notify}
                />
              ) : title === 'Delivery Scheduling' ||
                title === 'Dispatch Planning' ||
                title === 'Dispatch Tracking' ||
                title === 'Transportation' ? (
                <LogisticsPage
                  key={title}
                  mode={
                    title === 'Delivery Scheduling'
                      ? 'schedule'
                      : title === 'Dispatch Planning'
                        ? 'dispatch'
                        : title === 'Dispatch Tracking'
                          ? 'tracking'
                          : 'transport'
                  }
                  records={records}
                  view={view}
                  businessId={businessId}
                  locations={ctx.locationOptions}
                  canCreate={canPerformAction(role, 'create', title)}
                  canEdit={canPerformAction(role, 'edit', title)}
                  canDelete={canPerformAction(role, 'delete', title)}
                  createdBy={String(signedIn?.name || '')}
                  save={save}
                  notify={notify}
                />
              ) : title === 'Procurement' ? (
                <PurchaseBills
                  records={records}
                  businessId={businessId}
                  locations={ctx.locationOptions}
                  canCreate={canPerformAction(role, 'create', 'Procurement')}
                  canDelete={canPerformAction(role, 'delete', 'Procurement')}
                  canPay={canPerformAction(role, 'create', 'Payments')}
                  createdBy={String(signedIn?.name || '')}
                  save={save}
                  notify={notify}
                />
              ) : title === 'Sales Orders' || title === 'Quotation / Estimate' ? (
                <Billing
                  key={title}
                  shops={(records.Shops || []).filter((r) => r.businessId === businessId)}
                  quote={title === 'Quotation / Estimate'}
                  onConvert={(quoteRows) => {
                    const mine = (name: string) => (records[name] || []).filter((r) => r.businessId === businessId);
                    const done = convertQuote(quoteRows, ctx.businessStock, mine('Sales Orders'), asCustomers(balances));
                    if ('error' in done) return window.alert(done.error);
                    const others = (name: string) => (records[name] || []).filter((r) => r.businessId !== businessId);
                    save({
                      ...records,
                      Inventory: [...others('Inventory'), ...done.stock],
                      'Sales Orders': [...others('Sales Orders'), ...done.bills],
                      'Quotation / Estimate': (records['Quotation / Estimate'] || []).map((r) =>
                        quoteRows.some((q) => q.id === r.id) ? { ...r, status: 'Accepted', invoiceNo: done.invoiceNo } : r
                      ),
                    });
                    notify(`Invoice ${done.invoiceNo} created`);
                  }}
                  bills={scopedPageRecords}
                  allBills={(records[title] || []).filter((r) => r.businessId === businessId)}
                  stock={ctx.businessStock}
                  locations={ctx.locationOptions}
                  products={(records.Products || []).filter(
                    (r) => r.status !== 'Inactive' && (!r.businessId || r.businessId === businessId)
                  )}
                  pricing={(records['Pricing Management'] || []).filter(
                    (r) => !r.businessId || r.businessId === businessId
                  )}
                  customers={asCustomers(balances).filter((r) => isCustomer(r) && r.status !== 'Inactive')}
                  canRegister={canPerformAction(role, 'create', 'Business Partners') && canAccessRoute(role, '/partners')}
                  business={(records['User Management'] || []).find((u) => u.id === businessId)?.businessName || ''}
                  businessKey={String(businessId)}
                  stamp={{
                    businessId,
                    ownerEmail: signedIn?.email || signedIn?.phone,
                    createdBy: signedIn?.name,
                    salesRep: signedIn?.name,
                  }}
                  // Quotations follow their own permission, or the Sales Orders one when none is set
                  canCreate={title === 'Quotation / Estimate'
                    ? canPerformAction(role, 'create', 'Quotation / Estimate') || canPerformAction(role, 'create', 'Sales Orders')
                    : canPerformAction(role, 'create', 'Sales Orders')}
                  canDelete={title === 'Quotation / Estimate'
                    ? canPerformAction(role, 'delete', 'Quotation / Estimate') || canPerformAction(role, 'delete', 'Sales Orders')
                    : canPerformAction(role, 'delete', 'Sales Orders')}
                  canConvert={canPerformAction(role, 'create', 'Sales Orders')}
                  notify={notify}
                  onSave={(stock, bills, payment) =>
                    save({
                      ...records,
                      Payments: [...(records.Payments || []), ...(payment ? [{ ...payment, businessId }] : [])],
                      Inventory: [...(records.Inventory || []).filter((r) => r.businessId !== businessId), ...stock],
                      [title]: [...(records[title] || []).filter((r) => r.businessId !== businessId), ...bills],
                    })
                  }
                />
              ) : currentPath === '/profile' ? (
                <>
                  <ProfilePage role={role} />
                  {signedIn && (
                    <MyProfile
                      key={signedIn.id}
                      me={signedIn as UserRecord}
                      notify={notify}
                      onSave={(updated) =>
                        save({
                          ...records,
                          'User Management': (records['User Management'] || []).map((u) =>
                            u.id === updated.id ? updated : u
                          ),
                        })
                      }
                    />
                  )}
                </>
              ) : currentPath === '/settings' ? (
                <SettingsPage dark={dark} setDark={setDark} role={role} setRole={setRole} notify={notify}
  onLoadDemo={() => {
    if (!owner || !businessId) return notify('Log in as the business Owner to load demo data (Super Admin and Staff cannot).');
    if (!window.confirm('Add 3 months of demo data to this business? Earlier demo data will be replaced.')) return;
    try {
      save(seedThreeMonths(records, businessId, String(signedIn?.email || signedIn?.phone || ''), String(signedIn?.name || 'Owner')));
      notify('3 months of demo data loaded. Open Sales Orders, Payments or Reports.');
    } catch (e) {
      notify('Demo data could not be saved: ' + (e instanceof Error ? e.message : 'unknown error'));
    }
  }} />
              ) : currentPath === '/reports' || currentPath.startsWith('/reports/') ? (
                <ReportPage
                  records={view}
                  allRecords={records}
                  businessId={businessId}
                  title={title}
                  role={role}
                  notify={notify}
                />
              ) : title === 'Business Partners' ? (
                <PartiesPage
                  title={title}
                  role={role}
                  businessId={businessId}
                  records={records}
                  balances={balances}
                  scopedPageRecords={scopedPageRecords}
                  save={save}
                  notify={notify}
                />
              ) : (
                <>
                  {owner && (
                    <AdminInsights
                      title={title}
                      data={{ ...view, 'Business Partners': asCustomers(balances) }}
                      staff={myStaff}
                      business={signedIn?.businessName || signedIn?.name}
                    />
                  )}
                  {title === 'Products' && (
                    <InventoryTools
                      records={records}
                      items={(records.Products || []).filter((r) => !r.businessId || r.businessId === businessId)}
                      stock={(records.Inventory || []).filter((r) => r.businessId === businessId)}
                      adjustments={view['Stock Adjustments'] || []}
                      scrap={view['Scrap Inventory'] || []}
                      locations={ctx.locationOptions}
                      businessId={businessId}
                      canEditStock={canPerformAction(role, 'edit', 'Inventory') || canPerformAction(role, 'edit', 'Products')}
                      createdBy={String(signedIn?.name || '')}
                      notify={notify}
                      onAdjustStock={(nextInventory, entry) =>
                        save({
                          ...records,
                          Inventory: [...(records.Inventory || []).filter((r) => r.businessId !== businessId), ...nextInventory],
                          'Stock Adjustments': [...(records['Stock Adjustments'] || []), entry],
                        })
                      }
                      onAddScrap={(entry) =>
                        save({
                          ...records,
                          'Scrap Inventory': [...(records['Scrap Inventory'] || []), entry],
                        })
                      }
                    />
                  )}
                  <DataPage
                    key={title}
                    title={title}
                    rows={
                      title === 'Products'
                        ? withStock(scopedPageRecords, view.Inventory || [])
                        : scopedPageRecords
                    }
                    allRows={records[title] || []}
                    siblings={view[title] || []}
                    role={role}
                    onAddMaster={(master, name) => {
                      const value = name.trim();
                      const label = master === 'Categories' ? 'category' : 'brand';
                      if (!value) return `A valid ${label} name is required`;
                      const current = records[master] || [];
                      if (
                        current.some(
                          (r) =>
                            (!r.businessId || r.businessId === businessId) &&
                            String(r.name || '').trim().toLowerCase() === value.toLowerCase()
                        )
                      )
                        return `This ${label} already exists`;
                      const id = Math.max(0, ...current.map((r) => Number(r.id) || 0)) + 1;
                      save({ ...records, [master]: [...current, { id, name: value, status: 'Active', businessId }] });
                      notify(`${label[0].toUpperCase()}${label.slice(1)} added successfully`);
                      return '';
                    }}
                    onSave={(edited, message) => {
                      const rows =
                        title === 'Products'
                          ? edited.map(({ stock, stockAt, stockLocation, stockQty, ...item }) => item)
                          : edited;
                      const shown = new Set(scopedPageRecords.map((r) => r.id));
                      const hidden = (records[title] || []).filter((r) => !shown.has(r.id));
                      const next: Record<string, Row[]> = {
                        ...records,
                        [title]: [...hidden, ...(title === 'User Management' ? rows : rows.map((r) => ({ ...r, businessId })))],
                      };
                      if (title === 'Procurement') {
                        const result = applyPurchases(
                          ctx.businessStock,
                          scopedPageRecords,
                          next[title].filter((r) => !hidden.some((h) => h.id === r.id))
                        );
                        next[title] = [...hidden, ...result.purchases];
                        next.Inventory = [
                          ...(records.Inventory || []).filter((r) => r.businessId !== businessId),
                          ...result.stock.map((r) => ({ ...r, businessId })),
                        ];
                      }
                      if (title === 'Sales Orders') {
                        const result = applyBills(
                          ctx.businessStock,
                          scopedPageRecords,
                          next[title].filter((r) => !hidden.some((h) => h.id === r.id))
                        );
                        next[title] = [...hidden, ...result.bills];
                        next.Inventory = [
                          ...(records.Inventory || []).filter((r) => r.businessId !== businessId),
                          ...result.stock,
                        ];
                      }
                      if (title === 'Products') {
                        next.Inventory = [
                          ...(records.Inventory || []).filter((r) => r.businessId !== businessId),
                          ...syncStock(ctx.businessStock, scopedPageRecords, rows),
                        ];
                        const added = edited.find((r) => r.stockLocation);
                        const item = added && rows.find((r) => r.id === added.id);
                        if (added && item) {
                          next.Inventory = setStock(
                            next.Inventory,
                            { ...item, businessId },
                            added.stockLocation,
                            Number(added.stockQty),
                            businessId
                          );
                        }
                        const syncMaster = (masterName: string, field: string) => {
                          const current = next[masterName] || [];
                          const values = [
                            ...new Set(rows.map((product) => String(product[field] || '').trim()).filter(Boolean)),
                          ];
                          const otherBusiness = current.filter((item) => item.businessId && item.businessId !== businessId);
                          const thisBusiness = current.filter((item) => !item.businessId || item.businessId === businessId);
                          const additions = values
                            .filter(
                              (value) =>
                                !thisBusiness.some(
                                  (item) => String(item.name || '').trim().toLowerCase() === value.toLowerCase()
                                )
                            )
                            .map((value, index) => ({
                              id: Math.max(0, ...current.map((item) => Number(item.id) || 0)) + index + 1,
                              name: value,
                              status: 'Active',
                              businessId,
                            }));
                          next[masterName] = [...otherBusiness, ...thisBusiness, ...additions];
                        };
                        syncMaster('Categories', 'category');
                        syncMaster('Brands', 'brand');
                        syncMaster('Units of Measure', 'unit');
                        const otherBusinessRates = (records['Pricing Management'] || []).filter(
                          (r) => r.businessId && r.businessId !== businessId
                        );
                        const productRates = rows.map((product) => ({
                          id: Number(product.id),
                          product: product.name,
                          brand: product.brand || '',
                          unit: product.unit || '',
                          rate: Number(product.rate) || 0,
                          businessId,
                        }));
                        next['Pricing Management'] = [...otherBusinessRates, ...productRates];
                      }
                      save(next);
                      notify(message);
                    }}
                    notify={notify}
                  />
                </>
              )}
            </div>

            <footer className="footer">
              © 2026 Al-Qaswaa Marketing{' '}
              <span>Owner &amp; Staff Workspace · LocalStorage mode</span>
            </footer>
          </main>

          {mobileMenu && <div className="scrim" onClick={() => setMobileMenu(false)} />}
          {toast && (
            <div
              key={toast}
              role="status"
              className={`fx-toast ${
                /delet/i.test(toast)
                  ? 'delete'
                  : /not permit|required|valid|already/i.test(toast)
                    ? 'error'
                    : ''
              }`}
            >
              {/not permit|required|valid|already/i.test(toast) ? (
                <AlertTriangle size={18} />
              ) : (
                <CheckCircle2 size={18} />
              )}
              {toast}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default App;