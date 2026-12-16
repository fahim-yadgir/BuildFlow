import { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { portal, portalOf } from './auth/portal';
import { limitReached } from './pages/superadmin/subscription';

import {
  LayoutDashboard,
  Package,
  Truck,
  ShoppingCart,
  Boxes,
  Users,
  Wallet,
  ChartNoAxesCombined,
  Settings,
  Menu,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  Plus,
  Download,
  Filter,
  ArrowUpRight,
  TrendingUp,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  X,
  LogOut,
  CalendarDays,
  Smartphone,
  ShieldCheck,
  FileSpreadsheet,
  Lock,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import {
  type RoleName,
  getRolePolicy,
  canAccessRoute,
  canPerformAction,
  setCurrentUser,
  clearCurrentUser,
  PARTNER_TYPES,
} from './rbac/rbac';
import Login from './pages/Login';
import StockTransfer from './pages/admin/StockTransfer';
import { applyBills, applyPurchases, availableStock } from './services/stock';
import Billing from './pages/admin/Billing';
import AdminInsights from './pages/admin/AdminInsights';
import MyProfile from './pages/admin/MyProfile';
import PermissionGrid, { roleTemplate } from './components/PermissionGrid';
import SuperAdmin from './pages/superadmin/SuperAdmin';
import { findSession, hashPassword, phoneKey, type UserRecord } from './auth/auth';
import { GSTIN_RE, INDIAN_STATES, PAN_RE, stateFromGst } from './services/partners';
import { navGroups, roles, initialRecords, initialActivities } from './data/mockData';

type Row = Record<string, any>;

const CURRENCY_FIELDS = new Set([
  'amount',
  'total',
  'freight',
  'minPrice',
  'rate',
  'creditLimit',
  'outstanding',
  'available',
]);

const NUMERIC_FIELDS = new Set([
  'price',
  'rate',
  'ordered',
  'delivered',
  ...CURRENCY_FIELDS,
  'quantity',
  'bags',
  'stock',
  'gstRate',
  'items',
  'ordered',
  'dispatched',
  'delivered',
  'short',
]);

const iconFor = (label: string) =>
  label.includes('Dashboard') ? (
    <LayoutDashboard size={17} />
  ) : label.includes('Product') ||
    label.includes('Inventory') ||
    label.includes('Categories') ||
    label.includes('Units') ||
    label.includes('Brands') ? (
    <Package size={17} />
  ) : label.includes('Procurement') ? (
    <ShoppingCart size={17} />
  ) : label.includes('Sales') ? (
    <ChartNoAxesCombined size={17} />
  ) : label.includes('Transport') ||
    label.includes('Dispatch') ||
    label.includes('Delivery') ? (
    <Truck size={17} />
  ) : label.includes('Credit') || label.includes('Expenses') ? (
    <Wallet size={17} />
  ) : label.includes('Partner') ||
    label.includes('User') ||
    label.includes('Profile') ? (
    <Users size={17} />
  ) : label.includes('Mobile') ? (
    <Smartphone size={17} />
  ) : (
    <Settings size={17} />
  );

const money = (n: number) =>
  new Intl.NumberFormat('en-AE', {
    style: 'currency',
    currency: 'AED',
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

const STATUS_OPTIONS: Record<string, string[]> = {
  Shops: ['Active', 'Inactive'],
  Godowns: ['Active', 'Inactive'],
  'User Management': ['Active', 'Inactive'],
  Products: ['Active', 'Inactive'],
  Categories: ['Active', 'Inactive'],
  'Business Partners': ['Active', 'Inactive'],
  Inventory: ['In Stock', 'Low Stock', 'Out of Stock'],
  'Sales Orders': ['Pending', 'Paid', 'Cancelled'],
  'Quotation / Estimate': ['Draft', 'Sent', 'Accepted', 'Rejected', 'Expired'],
  Procurement: ['Received', 'Ordered', 'Cancelled'],
  'Dispatch Tracking': ['Pending', 'Dispatched', 'Delivered'],
};

const SCHEMA: Record<string, string[]> = {
  Products: ['name', 'code', 'category', 'brand', 'unit', 'hsnCode', 'gstRate', 'minPrice', 'rate', 'description', 'status'],
  Categories: ['name', 'description', 'status'],
  Procurement: ['reference', 'date', 'supplier', 'product', 'brand', 'unit', 'quantity', 'rate', 'total', 'status'],
  Inventory: ['product', 'brand', 'category', 'hsnCode', 'gstRate', 'unit', 'quantity', 'price', 'status'],
  'Sales Orders': ['order', 'date', 'retailer', 'product', 'quantity', 'rate', 'total', 'status'],
  'Quotation / Estimate': ['reference', 'date', 'customer', 'validUntil', 'amount', 'status'],
  'Dispatch Tracking': ['reference', 'date', 'order', 'retailer', 'deliveryAddress', 'ordered', 'delivered', 'driver', 'status'],
  Shops: ['name', 'address', 'city', 'phone', 'manager', 'status'],
  Godowns: ['name', 'address', 'city', 'capacity', 'manager', 'status'],
  'Business Partners': ['name', 'type', 'contactPerson', 'phone', 'email', 'gstNumber', 'pan', 'address', 'city', 'state', 'pincode', 'creditLimit', 'outstanding', 'status'],
  'User Management': ['name', 'email', 'phone', 'role', 'locations', 'status'],
};

// Table columns when the full form has more fields than fit on screen
const TABLE_COLUMNS: Record<string, string[]> = {
  Categories: ['name', 'description', 'status'],
  Products: ['name', 'code', 'category', 'brand', 'unit', 'minPrice', 'rate', 'status'],
  'Business Partners': ['name', 'type', 'phone', 'gstNumber', 'city', 'creditLimit', 'outstanding', 'status'],
};
const CATEGORY_LABELS: Record<string, string> = { name: 'Category name', description: 'Description' };
const PRODUCT_LABELS: Record<string, string> = { name: 'Product name', code: 'Product code / SKU', category: 'Category', brand: 'Brand', unit: 'Unit of measure', hsnCode: 'HSN code', gstRate: 'GST rate (%)', minPrice: 'Minimum selling price', rate: 'Selling price', description: 'Description' };
const INVENTORY_LABELS: Record<string, string> = { hsnCode: 'HSN / SAC code', gstRate: 'GST rate (%)', price: 'Inventory unit cost' };
const PARTNER_LABELS: Record<string, string> = {
  name: 'Customer / business name', contactPerson: 'Contact person', phone: 'Mobile number', email: 'Email',
  gstNumber: 'GST number (GSTIN)', pan: 'PAN number', address: 'Address', city: 'City', state: 'State', pincode: 'Pincode',
  creditLimit: 'Credit limit', outstanding: 'Outstanding',
};
const labelOf = (title: string, k: string) =>
  (title === 'Categories' && CATEGORY_LABELS[k]) || (title === 'Products' && PRODUCT_LABELS[k]) || (title === 'Business Partners' && PARTNER_LABELS[k]) || (title === 'Inventory' && INVENTORY_LABELS[k]) || COLUMN_LABELS[k] || k.replace(/([A-Z])/g, ' $1');
const OPTIONAL_FIELDS: Record<string, string[]> = {
  '*': ['email', 'phone'],
  'Business Partners': ['email', 'phone', 'contactPerson', 'gstNumber', 'pan', 'pincode', 'creditLimit', 'outstanding'],
  Products: ['hsnCode', 'gstRate', 'minPrice', 'rate', 'description'],
};
const isOptional = (title: string, k: string) => (OPTIONAL_FIELDS[title] ?? OPTIONAL_FIELDS['*']).includes(k);
const WIDE_FIELDS = ['address'];
const FIELD_PROPS: Record<string, Record<string, any>> = {
  gstNumber: { maxLength: 15, placeholder: '27ABCDE1234F1Z5' },
  hsnCode: { maxLength: 8, placeholder: 'Enter HSN / SAC code' },
  gstRate: { placeholder: 'Enter GST percentage (e.g. 5, 12, 18, 28)' },
  pan: { maxLength: 10, placeholder: 'ABCDE1234F' },
  pincode: { maxLength: 6, inputMode: 'numeric', placeholder: '421301' },
};

// Modules whose records belong to one shop or godown
const LOCATION_MODULES = ['Procurement', 'Inventory', 'Sales Orders', 'Delivery Scheduling', 'Dispatch Planning', 'Dispatch Tracking', 'Transportation', 'Expenses'];
let locationOptions: string[] = [];
let customerOptions: string[] = [];
let supplierOptions: string[] = [];
let businessStock: Row[] = [];
let productCategoryOptions: string[] = [];
let productBrandOptions: string[] = [];
let productUnitOptions: string[] = [];
const COLUMN_LABELS: Record<string, string> = { retailer: 'customer', order: 'bill no' };
const splitLocations = (v: unknown) => String(v || '').split(' | ').filter(Boolean);

function optionsFor(title: string, key: string, role: RoleName): string[] | undefined {
  if (key === 'location') return locationOptions;
  if (title === 'Products' && key === 'category') return ['', ...productCategoryOptions, '__ADD_NEW__'];
  if (title === 'Products' && key === 'brand') return ['', ...productBrandOptions, '__ADD_NEW__'];
  if (title === 'Products' && key === 'unit') return ['', ...productUnitOptions, '__ADD_NEW__'];
  if (title === 'Business Partners' && key === 'state') return ['', ...INDIAN_STATES];
  if (title === 'Procurement' && key === 'supplier') return supplierOptions;
  if (title === 'Sales Orders' && key === 'retailer') return customerOptions;
  if (title === 'Quotation / Estimate' && key === 'customer') return customerOptions;
  if (title === 'Sales Orders' && key === 'product') return [...new Set(businessStock.map((r) => String(r.product)))];
  if (key === 'role') return role === 'Super Admin' ? ['Administrator'] : roles.filter((r) => r !== 'Administrator' && (r as string) !== 'Super Admin');
  if (key === 'status' && STATUS_OPTIONS[title]) return STATUS_OPTIONS[title];
  if (key === 'type' && title === 'Business Partners')
    return PARTNER_TYPES[role] ?? ['Retailer', 'Supplier', 'Contractor', 'Architect', 'Broker', 'Transporter'];
  return undefined;
}

function scopeRowsForRole(rows: Row[], role: RoleName): Row[] {
  const policy = getRolePolicy(role);
  const types = PARTNER_TYPES[role];
  if (types) rows = rows.filter((r) => !('phone' in r) || types.includes(r.type));
  // Super Admin manages admins; each admin manages only the staff they created
  rows = rows.filter((r) => !('role' in r) || (role === 'Super Admin' ? r.role === 'Administrator' : r.ownerEmail === policy.email));
  if (policy.dataScope === 'all') return rows;

  const matchesUser = (r: Row) => {
    const candidates = [
      r.ownerEmail,
      r.actorEmail,
      r.createdBy,
      r.salesRep,
      r.assignedTo,
      r.driver,
    ]
      .filter(Boolean)
      .map((v) => String(v).toLowerCase());

    if (candidates.length === 0) return true;
    return (
      candidates.includes(policy.email.toLowerCase()) ||
      candidates.includes(policy.employeeName.toLowerCase())
    );
  };

  return rows.filter(matchesUser);
}

function App() {
  const [logged, setLogged] = useState(() => localStorage.getItem('alq_logged') === 'yes');
  const [role, setRole] = useState<RoleName>(
    () => (localStorage.getItem('alq_role') as RoleName) || 'Administrator'
  );
  const [dark, setDark] = useState(() => localStorage.getItem('alq_theme') === 'dark');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [expandedNavGroup, setExpandedNavGroup] = useState<string | null>(null);
  // The signed in account is part of the state, so signing in shows the right user straight away
  const [sessionId, setSessionId] = useState(() => localStorage.getItem('alq_email') || '');
  const [records, setRecords] = useState<Record<string, Row[]>>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('alq_records') || '{}');
      const merged = { ...initialRecords, ...stored };
      const legacyRates = merged['Pricing Management'] || [];
      merged.Products = (merged.Products || []).map((product: Row) => {
        const legacy = legacyRates.find((rate: Row) => String(rate.product).toLowerCase() === String(product.name).toLowerCase() && (!rate.brand || !product.brand || String(rate.brand).toLowerCase() === String(product.brand).toLowerCase()));
        return legacy ? { ...product, minPrice: product.minPrice ?? legacy.minPrice, rate: product.rate ?? legacy.rate } : product;
      });
      return merged;
    } catch {
      return initialRecords;
    }
  });
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);

  const account = useMemo(
  () =>
    findSession(
      (records['User Management'] || []) as UserRecord[],
      sessionId
    ),
  [records, sessionId]
);

// Set while rendering, so the name, email and permissions below are the signed in staff member's own
setCurrentUser(account);
useEffect(() => () => clearCurrentUser(), []);
  if (logged && !account) {
    localStorage.removeItem('alq_logged');
    setLogged(false);
  } else if (account && account.role !== role) setRole(account.role);

  const location = useLocation();
  const navigate = useNavigate();
  const policy = getRolePolicy(role);

  // Legacy master pages other than Categories remain redirected; Categories has its own management page.
  useEffect(() => {
    if (['/units', '/brands', '/pricing', '/categories'].includes(location.pathname)) navigate('/products', { replace: true });
  }, [location.pathname, navigate]);

  // Keep the sidebar section containing the current page expanded.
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

  // Someone signed in on the plain address is moved to their own portal address
  useEffect(() => {
    if (logged && account && !portal) window.location.replace(`/${portalOf(account.role)}${location.pathname}`);
  }, [logged, account?.role]);

  // A portal address opens only for the matching kind of account
  const signedInHere = logged && !!account && (!portal || portalOf(account.role) === portal);

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  };

  const save = (next: Record<string, Row[]>) => {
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

  const pathOf = (name: string) => navGroups.flatMap((g) => g.items).find((i) => i[0] === name)?.[1] || '/';
  // All roles use the same grouped navigation; RBAC filters each user's accessible pages.
  const menu = permittedNavGroups;
  const hasRouteAccess = canAccessRoute(role, currentPath);
  // Each client (admin) sees only the records of their own business
  const signedIn = (records['User Management'] || []).find((u) => String(u.id) === localStorage.getItem('alq_email'));
  const businessId =
    signedIn?.role === 'Administrator'
      ? signedIn.id
      : (records['User Management'] || []).find((u) => u.role === 'Administrator' && (u.email || u.phone) === signedIn?.ownerEmail)?.id;
  const allLocations = (['Shops', 'Godowns'] as const).flatMap((k) =>
    (records[k] || []).filter((r) => r.businessId === businessId).map((r) => `${k.slice(0, -1)}: ${r.name}`)
  );
  const isAdmin = signedIn?.role === 'Administrator';
  locationOptions = isAdmin ? allLocations : splitLocations(signedIn?.locations);
  businessStock = (records.Inventory || []).filter((r) => r.businessId === businessId);
  productCategoryOptions = [...new Set([...(records.Categories || []).filter((r) => (!r.businessId || r.businessId === businessId) && r.status !== 'Inactive').map((r) => String(r.name || '').trim()), ...(records.Products || []).filter((r) => !r.businessId || r.businessId === businessId).map((r) => String(r.category || '').trim())].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  productBrandOptions = [...new Set([...(records.Brands || []).filter((r) => !r.businessId || r.businessId === businessId).map((r) => String(r.name || '').trim()), ...(records.Products || []).filter((r) => !r.businessId || r.businessId === businessId).map((r) => String(r.brand || '').trim())].filter(Boolean))];
  productUnitOptions = [...new Set([...(records['Units of Measure'] || []).filter((r) => !r.businessId || r.businessId === businessId).map((r) => String(r.name || '').trim()), ...(records.Products || []).filter((r) => !r.businessId || r.businessId === businessId).map((r) => String(r.unit || '').trim())].filter(Boolean))];
  customerOptions = (records['Business Partners'] || [])
    .filter((r) => r.businessId === businessId && !['Supplier', 'Transporter'].includes(r.type))
    .map((r) => String(r.name));
  supplierOptions = (records['Business Partners'] || [])
    .filter((r) => r.businessId === businessId && r.type === 'Supplier')
    .map((r) => String(r.name));
  const view: Record<string, Row[]> = Object.fromEntries(
    Object.entries(records).map(([k, list]) => [k, k === 'User Management' ? list : list.filter((r) => r.businessId === businessId && (isAdmin || !LOCATION_MODULES.includes(k) || locationOptions.includes(r.location)))])
  );
  const myStaff = (records['User Management'] || []).filter((u) => u.ownerEmail && u.ownerEmail === (signedIn?.email || signedIn?.phone));
  const scopedPageRecords = scopeRowsForRole(
    title === 'Categories'
      ? (records.Categories || []).filter((r) => !r.businessId || r.businessId === businessId)
      : (view[title] || []),
    role,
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
            localStorage.setItem('alq_email', email);
            setSessionId(email);
            setRole(r);
            localStorage.setItem('alq_role', r);
            localStorage.setItem('alq_logged', 'yes');
            setLogged(true);
            navigate('/');
          }}
        />
      ) : (
        <>
          <aside
            className={`sidebar ${collapsed ? 'collapsed' : ''} ${
              mobileMenu ? 'mobile-open' : ''
            }`}
          >
            <div className="brand">
              <div className="brand-mark">AQ</div>
              {!collapsed && (
                <div>
                  <b>AL-QASWAA</b>
                  <small>MARKETING ERP</small>
                </div>
              )}
              <button
                type="button"
                className="icon-btn sidebar-close"
                onClick={() => setMobileMenu(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="side-scroll">
              {menu.map((group) => {
                const isExpanded = expandedNavGroup === group.title;
                const hasActivePage = group.items.some(([, path]) => location.pathname === path);

                return (
                  <section className={`nav-group ${isExpanded ? 'expanded' : ''}`} key={group.title}>
                    <button
                      type="button"
                      className={`nav-caption nav-group-toggle ${hasActivePage ? 'has-active-page' : ''}`}
                      title={group.title}
                      aria-expanded={isExpanded}
                      onClick={() => {
                        if (collapsed) setCollapsed(false);
                        setExpandedNavGroup((current) => current === group.title ? null : group.title);
                      }}
                    >
                      <span>{!collapsed ? group.title : group.title.slice(0, 1)}</span>
                      {!collapsed && (
                        <ChevronDown
                          size={15}
                          className={`nav-group-chevron ${isExpanded ? 'rotated' : ''}`}
                        />
                      )}
                    </button>

                    {isExpanded && !collapsed && (
                      <div className="nav-submenu">
                        {group.items.map(([label, path]) => (
                          <button
                            type="button"
                            key={path}
                            className={`nav-link ${location.pathname === path ? 'active' : ''}`}
                            title={label === 'Business Partners' ? 'Parties' : label === 'Sales Orders' ? 'Invoice / Bill' : label}
                            onClick={() => {
                              navigate(path);
                              setMobileMenu(false);
                            }}
                          >
                            {iconFor(label)}
                            <span>{label === 'Business Partners' ? 'Parties' : label === 'Sales Orders' ? 'Invoice / Bill' : label}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {collapsed && group.items.map(([label, path]) => (
                      <button
                        type="button"
                        key={path}
                        className={`nav-link ${location.pathname === path ? 'active' : ''}`}
                        title={label === 'Business Partners' ? 'Parties' : label === 'Sales Orders' ? 'Invoice / Bill' : label}
                        onClick={() => {
                          setCollapsed(false);
                          setExpandedNavGroup(group.title);
                          navigate(path);
                          setMobileMenu(false);
                        }}
                      >
                        {iconFor(label)}
                      </button>
                    ))}
                  </section>
                );
              })}
            </div>
            {!collapsed && (
              <div className="sidebar-foot">
                <div className="secure">
                  <ShieldCheck size={17} />
                  <span>
                    <b>RBAC active · {policy.dataScope}</b>
                    <small>{policy.department}</small>
                  </span>
                </div>
              </div>
            )}
          </aside>

          <main className={`main-area ${collapsed ? 'wide' : ''}`}>
            <header className="topbar">
              <div className="top-left">
                <button
                  type="button"
                  className="icon-btn menu-toggle"
                  onClick={() => setMobileMenu(true)}
                >
                  <Menu />
                </button>
                <button
                  type="button"
                  className="icon-btn collapse-toggle"
                  onClick={() => setCollapsed(!collapsed)}
                >
                  <Menu />
                </button>
                <div className="breadcrumb">
                  Workspace <span>/</span> <b>{title}</b>
                </div>
              </div>

              <div className="top-actions">
                <div className="global-search">
                  <Search size={16} />
                  <input
                    placeholder="Search anything..."
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        notify('Global search is ready for API integration');
                      }
                    }}
                  />
                </div>

                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setDark(!dark)}
                  title="Toggle theme"
                >
                  {dark ? <Sun size={18} /> : <Moon size={18} />}
                </button>
                <button
                  type="button"
                  className="icon-btn notification"
                  onClick={() => notify('You are all caught up')}
                >
                  <Bell size={18} />
                  <i />
                </button>
                <button
                  type="button"
                  className="profile-btn"
                  onClick={() => navigate('/profile')}
                  title="View employee profile & role permissions"
                >
                  <div className="avatar">{policy.employeeName.slice(0, 1)}</div>
                  <div className="profile-text">
                    <b>{policy.employeeName}</b>
                    <small>{role}</small>
                  </div>
                  <ChevronDown size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={logout}
                  title="Sign out"
                >
                  <LogOut size={17} />
                </button>
              </div>
            </header>

            <div className="content">
              {!hasRouteAccess ? (
                <AccessDenied role={role} path={currentPath} onBack={() => navigate('/')} />
              ) : dashboard ? (
                role === 'Administrator' ? (
                  <AdminInsights title="Dashboard" data={view} staff={myStaff} />
                ) : (
                  <Dashboard records={view} navigate={navigate} role={role} />
                )
              ) : currentPath === '/stock-transfers' ? (
                <StockTransfer
                  inventory={(records.Inventory || []).filter((r) => r.businessId === businessId)}
                  history={view['Stock Transfers'] || []}
                  mine={locationOptions}
                  all={allLocations}
                  canCreate={canPerformAction(role, 'create', 'Stock Transfers')}
                  notify={notify}
                  onTransfer={(inventory, entry) =>
                    save({
                      ...records,
                      Inventory: [...(records.Inventory || []).filter((r) => r.businessId !== businessId), ...inventory],
                      'Stock Transfers': [...(records['Stock Transfers'] || []), { ...entry, businessId }],
                    })
                  }
                />
              ) : title === 'Sales Orders' ? (
                
<Billing
  bills={scopedPageRecords}
  allBills={(records['Sales Orders'] || []).filter(
    (r) => r.businessId === businessId
  )}
  stock={businessStock}
  locations={locationOptions}
  products={(records.Products || []).filter((r) => r.status !== 'Inactive' && (!r.businessId || r.businessId === businessId))}
  pricing={(records['Pricing Management'] || []).filter(
    (r) => !r.businessId || r.businessId === businessId
  )}
  customers={(records['Business Partners'] || []).filter(
    (r) =>
      r.businessId === businessId &&
      !['Supplier', 'Transporter'].includes(String(r.type || '')) &&
      r.status !== 'Inactive'
  )}
  canRegister={
    canPerformAction(role, 'create', 'Business Partners') &&
    canAccessRoute(role, '/partners')
  }
  business={
    (records['User Management'] || []).find(
      (u) => u.id === businessId
    )?.businessName || ''
  }
  businessKey={String(businessId)}
  stamp={{
    businessId,
    ownerEmail: signedIn?.email || signedIn?.phone,
    createdBy: signedIn?.name,
    salesRep: signedIn?.name,
  }}
  canCreate={canPerformAction(role, 'create', 'Sales Orders')}
  canDelete={canPerformAction(role, 'delete', 'Sales Orders')}
  notify={notify}
  onSave={(stock, bills) =>
    save({
      ...records,
      Inventory: [
        ...(records.Inventory || []).filter(
          (r) => r.businessId !== businessId
        ),
        ...stock,
      ],
      'Sales Orders': [
        ...(records['Sales Orders'] || []).filter(
          (r) => r.businessId !== businessId
        ),
        ...bills,
      ],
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
                      onSave={(updated) => save({ ...records, 'User Management': (records['User Management'] || []).map((u) => (u.id === updated.id ? updated : u)) })}
                    />
                  )}
                </>
              ) : currentPath === '/settings' ? (
                <SettingsPage
                  dark={dark}
                  setDark={setDark}
                  role={role}
                  setRole={setRole}
                  notify={notify}
                />
              ) : currentPath === '/mobile' ? (
                <MobilePage records={view} role={role} notify={notify} />
              ) : currentPath.startsWith('/reports/') ? (
                <ReportPage records={view} title={title} role={role} notify={notify} />
              ) : (
                <>
                {role === 'Administrator' && <AdminInsights title={title} data={view} staff={myStaff} business={signedIn?.businessName || signedIn?.name} />}
                <DataPage
                  key={title}
                  title={title}
                  rows={scopedPageRecords}
                  allRows={records[title] || []}
                  siblings={view[title] || []}
                  role={role}
                  planLimit={
                    signedIn && (title === 'Shops' || title === 'Godowns')
                      ? limitReached(
                          ((records['User Management'] || []).find((u) => u.id === businessId) ?? signedIn) as UserRecord,
                          title,
                          (records.Shops || []).filter((r) => r.businessId === businessId).length,
                          (records.Godowns || []).filter((r) => r.businessId === businessId).length,
                        )
                      : ''
                  }
                  onAddMaster={(master, name) => {
                    const value = name.trim();
                    const label = master === 'Categories' ? 'category' : 'brand';
                    if (!value) return `A valid ${label} name is required`;
                    const current = records[master] || [];
                    if (current.some((r) => (!r.businessId || r.businessId === businessId) && String(r.name || '').trim().toLowerCase() === value.toLowerCase()))
                      return `This ${label} already exists`;
                    const id = Math.max(0, ...current.map((r) => Number(r.id) || 0)) + 1;
                    save({ ...records, [master]: [...current, { id, name: value, status: 'Active', businessId }] });
                    notify(`${label[0].toUpperCase()}${label.slice(1)} added successfully`);
                    return '';
                  }}
                  onSave={(rows, message) => {
                    const shown = new Set(scopedPageRecords.map((r) => r.id));
                    const hidden = (records[title] || []).filter((r) => !shown.has(r.id));
                    const next: Record<string, Row[]> = { ...records, [title]: [...hidden, ...(title === 'User Management' ? rows : rows.map((r) => ({ ...r, businessId })))] };
                    if (title === 'Procurement') {
                      const result = applyPurchases(businessStock, scopedPageRecords, next[title].filter((r) => !hidden.some((h) => h.id === r.id)));
                      next[title] = [...hidden, ...result.purchases];
                      next.Inventory = [...(records.Inventory || []).filter((r) => r.businessId !== businessId), ...result.stock.map((r) => ({ ...r, businessId }))];
                    }
                    if (title === 'Sales Orders') {
                      const result = applyBills(businessStock, scopedPageRecords, next[title].filter((r) => !hidden.some((h) => h.id === r.id)));
                      next[title] = [...hidden, ...result.bills];
                      next.Inventory = [...(records.Inventory || []).filter((r) => r.businessId !== businessId), ...result.stock];
                    }
                    if (title === 'Shops' || title === 'Godowns') {
                      const prefix = title.slice(0, -1);
                      rows.forEach((row) => {
                        const old = (records[title] || []).find((o) => o.id === row.id);
                        if (!old || old.name === row.name) return;
                        const from = `${prefix}: ${old.name}`;
                        const to = `${prefix}: ${row.name}`;
                        LOCATION_MODULES.forEach((m) => {
                          next[m] = (next[m] || []).map((r) => (r.businessId === businessId && r.location === from ? { ...r, location: to } : r));
                        });
                        next['Stock Transfers'] = (next['Stock Transfers'] || []).map((h) =>
                          h.businessId === businessId ? { ...h, from: h.from === from ? to : h.from, to: h.to === from ? to : h.to } : h
                        );
                        next['User Management'] = (next['User Management'] || []).map((u) =>
                          u.ownerEmail === (signedIn?.email || signedIn?.phone)
                            ? { ...u, locations: splitLocations(u.locations).map((l) => (l === from ? to : l)).join(' | ') }
                            : u
                        );
                      });
                    }
                    if (title === 'Products') {
                      // Keep category, brand and unit masters in sync with values entered on a product.
                      // A newly entered value is saved once and becomes available in future dropdowns.
                      const syncMaster = (masterName: string, field: string) => {
                        const current = next[masterName] || [];
                        const values = [...new Set(rows.map((product) => String(product[field] || '').trim()).filter(Boolean))];
                        const otherBusiness = current.filter((item) => item.businessId && item.businessId !== businessId);
                        const thisBusiness = current.filter((item) => !item.businessId || item.businessId === businessId);
                        const additions = values
                          .filter((value) => !thisBusiness.some((item) => String(item.name || '').trim().toLowerCase() === value.toLowerCase()))
                          .map((value, index) => ({ id: Math.max(0, ...current.map((item) => Number(item.id) || 0)) + index + 1, name: value, status: 'Active', businessId }));
                        next[masterName] = [...otherBusiness, ...thisBusiness, ...additions];
                      };
                      syncMaster('Categories', 'category');
                      syncMaster('Brands', 'brand');
                      syncMaster('Units of Measure', 'unit');
                      const otherBusinessRates = (records['Pricing Management'] || []).filter((r) => r.businessId && r.businessId !== businessId);
                      const productRates = rows.map((product) => ({
                        id: Number(product.id), product: product.name, brand: product.brand || '', unit: product.unit || '',
                        minPrice: Number(product.minPrice) || 0, rate: Number(product.rate) || 0, businessId,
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
              <span>RBAC frontend prototype · Enforce permissions on backend APIs</span>
            </footer>
          </main>

          {mobileMenu && <div className="scrim" onClick={() => setMobileMenu(false)} />}
          {toast && (
            <div key={toast} role="status" className={`fx-toast ${/delet/i.test(toast) ? 'delete' : /not permit|required|valid|already/i.test(toast) ? 'error' : ''}`}>
              {/not permit|required|valid|already/i.test(toast) ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
              {toast}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function AccessDenied({
  role,
  path,
  onBack,
}: {
  role: RoleName;
  path: string;
  onBack: () => void;
}) {
  return (
    <div className="access-denied-box">
      <div className="kpi-icon" style={{ width: 46, height: 46, margin: '0 auto' }}>
        <Lock size={22} />
      </div>
      <h2>Access restricted</h2>
      <p>
        Your current role (<b>{role}</b>) does not have permission to open <b>{path}</b>.
      </p>
      <button type="button" className="primary-btn" onClick={onBack}>
        Return to Dashboard
      </button>
    </div>
  );
}

function Dashboard({
  records,
  navigate,
  role,
}: {
  records: Record<string, Row[]>;
  navigate: (p: string) => void;
  role: RoleName;
}) {
  const policy = getRolePolicy(role);
  const isExecutiveOrAdmin = role === 'Administrator' || role === 'Owner / Management';

  const scopedSales = scopeRowsForRole(records['Sales Orders'] || [], role);
  const scopedPurchases = scopeRowsForRole(records.Procurement || [], role);
  const scopedDeliveries = scopeRowsForRole(records['Dispatch Tracking'] || [], role);
  const expenses = records.Expenses || [];
  const stock = records.Inventory || [];

  const ownSalesTotal = scopedSales.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
  const allSalesTotal = (records['Sales Orders'] || []).reduce(
    (sum, r) => sum + (Number(r.total) || 0),
    0
  );
  const totalPurchase = scopedPurchases.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  const visibleActivities =
    policy.dashboard.employeeActivities === 'all'
      ? initialActivities
      : initialActivities.filter(
          (a) => a.actorEmail === policy.email || a.actorRole === role
        );

  const kpis: Array<[string, string, string, string, LucideIcon]> = [];

  if (policy.dashboard.totalSales === 'all') {
    kpis.push(['Total sales', money(allSalesTotal), '12.8%', 'up', TrendingUp]);
  } else if (policy.dashboard.totalSales === 'own') {
    kpis.push(['My sales', money(ownSalesTotal), 'Personal scope', 'up', TrendingUp]);
  }

  if (policy.dashboard.totalPurchases) {
    kpis.push([
      policy.dataScope === 'all' ? 'Total purchases' : 'My purchases',
      money(totalPurchase),
      '8.2%',
      'up',
      ShoppingCart,
    ]);
  }

  if (policy.dashboard.completeInventory) {
    kpis.push(['Stock lines', String(stock.length), 'Across categories', 'neutral', Boxes]);
  }

  if (policy.dashboard.deliveryTracking === 'all') {
    kpis.push([
      'Pending deliveries',
      String((records['Dispatch Tracking'] || []).filter((d) => d.status !== 'Delivered').length),
      'Needs attention',
      'warn',
      Truck,
    ]);
  } else if (
    policy.dashboard.deliveryTracking === 'assigned' ||
    policy.dashboard.deliveryTracking === 'relevant'
  ) {
    kpis.push([
      'My deliveries',
      String(scopedDeliveries.filter((d) => d.status !== 'Delivered').length),
      policy.dashboard.deliveryTracking === 'assigned' ? 'Assigned to you' : 'Relevant scope',
      'warn',
      Truck,
    ]);
  }

  const showSalesTable =
    policy.dashboard.assignedOrders === 'all' || policy.dashboard.assignedOrders === 'own';

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OVERVIEW / {role.toUpperCase()}</div>
          <h1>
            Good morning, {policy.employeeName.split(' ')[0]} <span>✦</span>
          </h1>
          <p>
            {policy.department} · Data scope: <b>{policy.dataScope}</b>
          </p>
        </div>
        <div className="heading-actions">
          {canAccessRoute(role, '/reports/management') && policy.dashboard.financialReports && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate('/reports/management')}
            >
              <Download size={16} /> Reports
            </button>
          )}
          {canAccessRoute(role, '/sales') && canPerformAction(role, 'create') && (
            <button
              type="button"
              className="primary-btn"
              onClick={() => navigate('/sales')}
            >
              <Plus size={17} /> New sales order
            </button>
          )}
        </div>
      </div>

      {kpis.length > 0 && (
        <div className="kpi-grid">
          {kpis.map(([label, value, delta, kind, Icon]) => (
            <div className="kpi-card" key={label}>
              <div className="kpi-top">
                <span>{label}</span>
                <div className="kpi-icon">
                  <Icon size={18} />
                </div>
              </div>
              <strong>{value}</strong>
              <div className={`kpi-delta ${kind}`}>
                <TrendingUp size={13} />
                {delta}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="dashboard-grid">
        {isExecutiveOrAdmin && (
          <div className="panel chart-panel">
            <div className="panel-head">
              <div>
                <h3>Business performance</h3>
                <p>Monthly sales overview · AED</p>
              </div>
              <span className="select-pill">
                Last 6 months <ChevronDown size={13} />
              </span>
            </div>
            <div className="chart-area">
              <div className="chart-y">
                <span>80k</span>
                <span>60k</span>
                <span>40k</span>
                <span>20k</span>
                <span>0</span>
              </div>
              <div className="chart-bars">
                {[
                  ['Jul', 48],
                  ['Aug', 62],
                  ['Sep', 53],
                  ['Oct', 76],
                  ['Nov', 65],
                  ['Dec', 88],
                ].map(([m, v]) => (
                  <div className="bar-col" key={String(m)}>
                    <div className="bar-value">{v}k</div>
                    <div className="bar" style={{ height: `${v}%` }} />
                    <small>{m}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="panel">
          <div className="panel-head">
            <div>
              <h3>
                {policy.dashboard.completeInventory ? 'Inventory snapshot' : 'Employee activities'}
              </h3>
              <p>
                {policy.dashboard.completeInventory
                  ? 'Current stock by category'
                  : policy.dashboard.employeeActivities === 'all'
                  ? 'All logged employee activities'
                  : `Activities for ${policy.employeeName}`}
              </p>
            </div>
            {policy.dashboard.completeInventory && canAccessRoute(role, '/inventory') && (
              <button
                type="button"
                className="text-btn"
                onClick={() => navigate('/inventory')}
              >
                View all
              </button>
            )}
          </div>

          {policy.dashboard.completeInventory ? (
            <div className="stock-list">
              {stock.map((s, i) => (
                <div className="stock-row" key={s.id}>
                  <div className={`stock-dot dot-${i % 3}`} />
                  <div className="stock-info">
                    <b>{s.category}</b>
                    <small>{s.product}</small>
                  </div>
                  <div className="stock-value">
                    <b>{(Number(s.quantity) || 0).toLocaleString()}</b>
                    <small>{s.unit}</small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="activity-list">
              {visibleActivities.map((act) => (
                <div className="activity-item" key={act.id}>
                  <div className="activity-main">
                    <b>{act.action}</b>
                    <small>
                      {act.actorName} · {act.module}
                    </small>
                  </div>
                  <div className="activity-meta">
                    <span>{act.actorRole}</span>
                    <small>{act.time}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showSalesTable && (
        <div className="dashboard-grid lower-grid">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>{policy.dataScope === 'all' ? 'Recent sales orders' : 'My sales orders'}</h3>
                <p>
                  {policy.dataScope === 'all'
                    ? 'Latest retailer transactions'
                    : `Orders scoped to ${policy.employeeName}`}
                </p>
              </div>
              {canAccessRoute(role, '/sales') && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => navigate('/sales')}
                >
                  View orders
                </button>
              )}
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ORDER</th>
                    <th>RETAILER</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedSales.map((s) => (
                    <tr key={s.id}>
                      <td className="strong-cell">{s.order}</td>
                      <td>{s.retailer}</td>
                      <td>{money(s.total)}</td>
                      <td>
                        <Status value={s.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {isExecutiveOrAdmin && (
            <div className="panel alert-panel">
              <div className="panel-head">
                <div>
                  <h3>Operational alerts</h3>
                  <p>Items requiring attention</p>
                </div>
                <span className="alert-count">2</span>
              </div>
              <div className="alert-item">
                <div className="alert-icon warning">
                  <AlertTriangle size={17} />
                </div>
                <div>
                  <b>Low stock detected</b>
                  <small>Wall Putty 20kg · 180 bags remaining</small>
                </div>
              </div>
              <div className="alert-item">
                <div className="alert-icon info">
                  <Clock3 size={17} />
                </div>
                <div>
                  <b>Delivery in progress</b>
                  <small>DSP-0521 · 20 bags short recorded</small>
                </div>
              </div>
              <div className="alert-item">
                <div className="alert-icon success">
                  <CheckCircle2 size={17} />
                </div>
                <div>
                  <b>Expenses updated</b>
                  <small>{expenses.length} expense records available</small>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Status({ value }: { value: string }) {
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

function DataPage({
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
  planLimit: string;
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
  const canDelete = canPerformAction(role, 'delete', permissionModule);
  const canApprove = canPerformAction(role, 'approve', permissionModule);
  const canExport = canPerformAction(role, 'export', permissionModule);

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [masterKind, setMasterKind] = useState<'Categories' | 'Brands' | null>(null);
  const [masterName, setMasterName] = useState('');
  const [masterError, setMasterError] = useState('');
  const [unitFilter, setUnitFilter] = useState('');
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
  const columns = TABLE_COLUMNS[title] ?? keys;

  const filtered = rows.filter((r) =>
    JSON.stringify(r).toLowerCase().includes(query.toLowerCase()) &&
    (title !== 'Products' || !categoryFilter || String(r.category || '') === categoryFilter) &&
    (title !== 'Products' || !brandFilter || String(r.brand || '') === brandFilter) &&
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
    setForm(row ? { ...row, password: '' } : { ...defaults, ...prefill });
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
    if (LOCATION_MODULES.includes(title) && !locationOptions.includes(form.location))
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
      for (const [field, available] of [['category', productCategoryOptions], ['brand', productBrandOptions], ['unit', productUnitOptions]] as Array<[string, string[]]>) {
        const typed = String(form[field] || '').trim();
        const existing = available.find((value) => value.toLowerCase() === typed.toLowerCase());
        if (typed) form[field] = existing || typed;
      }
      if (rows.some((r) => r.id !== editing?.id && String(r.name || '').trim().toLowerCase() === productName)) return notify('This product already exists');
      if (productCode && rows.some((r) => r.id !== editing?.id && String(r.code || '').trim().toLowerCase() === productCode)) return notify('This product code already exists');
    }
    if (title === 'Sales Orders' || title === 'Procurement') {
      form.total = Math.round((Number(form.quantity) || 0) * (Number(form.rate) || 0) * 100) / 100;
    }
    if (title === 'Sales Orders') {
      const quantity = Number(form.quantity) || 0;
      const returned =
        editing?.stockApplied && editing.location === form.location && editing.product === form.product ? Number(editing.quantity) || 0 : 0;
      const available = availableStock(businessStock, form.location, form.product) + returned;
      if (!customerOptions.includes(form.retailer)) return notify('A valid customer is required. Add one in Customers');
      if (form.status !== 'Cancelled' && !(quantity > 0 && quantity <= available))
        return notify(`Enter a valid quantity. Only ${available} in stock at this location`);
    }
    if (title === 'Procurement') {
      if (!supplierOptions.includes(form.supplier)) return notify('A valid supplier is required. Add one with type Supplier');
      if (!(Number(form.quantity) > 0)) return notify('Enter a valid quantity');
      if (editing?.stockApplied) {
        const stays = form.status === 'Received' && form.location === editing.location && form.product === editing.product;
        const removed = Number(editing.quantity) - (stays ? Number(form.quantity) : 0);
        if (removed > availableStock(businessStock, editing.location, editing.product))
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
      if (!email && !phone) return notify('Email or mobile number is required');
      if (form.phone && phone.length !== 10) return notify('Enter a valid 10 digit mobile number');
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
        saved.permissions = form.permissions ?? roleTemplate(String(form.role));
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

  const approveRow = (row: Row) => {
    if (!canApprove) {
      notify('Your role does not permit approvals');
      return;
    }
    const next = rows.map((r) => (r.id === row.id ? { ...r, status: 'Approved' } : r));
    onSave(next, 'Record approved successfully');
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
    (k) => k !== 'total' && (role === 'Administrator' || !['creditLimit', 'outstanding'].includes(k))
  );
  const hasActionCol = canEdit || canDelete || canApprove;

  const masterLabel = masterKind === 'Categories' ? 'category' : 'brand';
  const masterList = masterKind === 'Categories' ? productCategoryOptions : productBrandOptions;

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
          <h1>{title}</h1>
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
              <Plus size={17} /> {title === 'Inventory' ? 'Create Item' : title === 'Products' ? 'Add Product' : title === 'User Management' ? 'Add Staff' : title === 'Quotation / Estimate' ? 'Create Quotation' : `Add ${title.replace(/s$/, '').replace('Management', 'entry')}`}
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
                {productCategoryOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <select className="secondary-btn compact" aria-label="Filter by brand" value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)}>
                <option value="">All brands</option>
                {productBrandOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <select className="secondary-btn compact" aria-label="Filter by unit" value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)}>
                <option value="">All units</option>
                {productUnitOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <select className="secondary-btn compact" aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All status</option>
                <option>Active</option>
                <option>Inactive</option>
              </select>
              {(categoryFilter || brandFilter || unitFilter || statusFilter || query) && (
                <button type="button" className="secondary-btn compact" onClick={() => { setCategoryFilter(''); setBrandFilter(''); setUnitFilter(''); setStatusFilter(''); setQuery(''); }}>Clear</button>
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
                        {canEdit && (
                          <button type="button" onClick={() => open(row)}>
                            Edit
                          </button>
                        )}
                        {canApprove && row.status && row.status !== 'Approved' && (
                          <button
                            type="button"
                            className="approve-action"
                            onClick={() => approveRow(row)}
                          >
                            Approve
                          </button>
                        )}
                        {canDelete && (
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
                <h2>{returnTo ? 'Register customer' : `${editing ? 'Edit' : 'Add'} ${title === 'User Management' ? 'staff' : title}`}</h2>
                <p>{returnTo ? 'Save to return to your invoice with this customer selected. ' : ''}Fields marked * are required.</p>
              </div>
              <button type="button" aria-label="Close" onClick={closeModal}><X /></button>
            </div>
            <div className="fx-bar" style={{ width: `${(100 * formKeys.filter((k) => String(form[k] ?? '') !== '').length) / formKeys.length}%` }} />
            <div className="fx-grid">
              {formKeys.map((k, i) => {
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
                      {locationOptions.length === 0 && <p>Add a shop or godown first.</p>}
                      {locationOptions.map((o) => (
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
                        type={k === 'password' ? 'password' : NUMERIC_FIELDS.has(k) ? 'number' : k === 'date' ? 'date' : k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'text'}
                        step="any" min={0} {...((title === 'Business Partners' || title === 'Inventory') ? FIELD_PROPS[k] : {})} />
                    )}
                  </label>
                );
              })}
              {title === 'User Management' && (
                <PermissionGrid
                  value={form.permissions ?? roleTemplate(String(form.role))}
                  onChange={(permissions) => setForm({ ...form, permissions })}
                  locations={locationOptions.map((value) => ({
                    value,
                    label: value.replace(/^(Shop|Godown): /, ''),
                    type: value.startsWith('Godown: ') ? ('Godown' as const) : ('Shop' as const),
                  }))}
                  selectedLocations={splitLocations(form.locations)}
                  onLocationsChange={(locations) => setForm({ ...form, locations: locations.join(' | ') })}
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

function ProfilePage({ role }: { role: RoleName }) {
  const policy = getRolePolicy(role);
  const enabledActions = Object.entries(policy.actions)
    .filter(([, allowed]) => allowed)
    .map(([act]) => act.toUpperCase());

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">IDENTITY / EMPLOYEE PROFILE</div>
          <h1>My Profile & Permissions</h1>
          <p>Active employee credentials, department assignment, and RBAC policy.</p>
        </div>
      </div>

      <div className="profile-grid">
        <div className="panel profile-card">
          <div className="profile-hero">
            <div className="avatar-lg">{policy.employeeName.slice(0, 1)}</div>
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>{policy.employeeName}</h3>
              <p style={{ margin: '4px 0 0', fontSize: 11, color: 'var(--color-primary)', fontWeight: 700 }}>
                {policy.role}
              </p>
            </div>
          </div>

          <div className="detail-rows">
            <div className="detail-row">
              <span>Employee ID</span>
              <b>{policy.employeeId}</b>
            </div>
            <div className="detail-row">
              <span>Email</span>
              <b>{policy.email}</b>
            </div>
            <div className="detail-row">
              <span>Department</span>
              <b>{policy.department}</b>
            </div>
            <div className="detail-row">
              <span>Record Scope</span>
              <b>{policy.dataScope.toUpperCase()}</b>
            </div>
          </div>
        </div>

        <div className="panel profile-card">
          <h3>Permitted Actions</h3>
          <p style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>
            Operations permitted for your assigned role in this workspace:
          </p>
          <div className="perm-tags">
            {enabledActions.length > 0 ? (
              enabledActions.map((a) => (
                <span className="perm-tag" key={a}>
                  {a}
                </span>
              ))
            ) : (
              <span className="readonly-badge">READ-ONLY</span>
            )}
          </div>

          <h3 style={{ marginTop: 22 }}>Permitted Routes</h3>
          <div className="perm-tags">
            {policy.allowedRoutes.map((route) => (
              <span className="perm-tag" key={route}>
                {route === '*' ? 'All Modules (*)' : route}
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function ReportPage({
  records,
  title,
  role,
  notify,
}: {
  records: Record<string, Row[]>;
  title: string;
  role: RoleName;
  notify: (s: string) => void;
}) {
  const canExport = canPerformAction(role, 'export', title);
  const total = (records.Expenses || []).reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const sales = (records['Sales Orders'] || []).reduce(
    (a, r) => a + (Number(r.total) || 0),
    0
  );

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">REPORTS / ANALYTICS</div>
          <h1>{title}</h1>
          <p>Operational insights based on shared demo records.</p>
        </div>
        {canExport && (
          <button
            type="button"
            className="primary-btn"
            onClick={() => notify('Report export prepared for API integration')}
          >
            <Download size={16} /> Export report
          </button>
        )}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Sales value</span>
          <strong>{money(sales)}</strong>
          <small>From sales orders</small>
        </div>
        <div className="kpi-card">
          <span>Operational expenses</span>
          <strong>{money(total)}</strong>
          <small>Recorded expenses</small>
        </div>
        <div className="kpi-card">
          <span>Inventory records</span>
          <strong>{(records.Inventory || []).length}</strong>
          <small>Tracked stock lines</small>
        </div>
        <div className="kpi-card">
          <span>Transport records</span>
          <strong>{(records.Transportation || []).length}</strong>
          <small>Vehicle assignments</small>
        </div>
      </div>

      <div className="panel report-panel">
        <div className="panel-head">
          <div>
            <h3>Report data overview</h3>
            <p>Use the module pages to edit underlying demo records.</p>
          </div>
        </div>
        <div className="report-links">
          {[
            ['Inventory', '/inventory'],
            ['Sales Orders', '/sales'],
            ['Credit Management', '/credit'],
            ['Dispatch Tracking', '/tracking'],
            ['Expenses', '/expenses'],
            ['Transportation', '/transport'],
          ].map(([name]) => (
            <div key={name}>
              <span>{name}</span>
              <b>{(records[name] || []).length} records</b>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function SettingsPage({
  dark,
  setDark,
  role,
  setRole,
  notify,
}: {
  dark: boolean;
  setDark: (b: boolean) => void;
  role: RoleName;
  setRole: (r: RoleName) => void;
  notify: (s: string) => void;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SYSTEM / CONFIGURATION</div>
          <h1>Workspace settings</h1>
          <p>Manage your appearance and demo workspace preferences.</p>
        </div>
      </div>

      <div className="settings-grid">
        <div className="panel setting-card">
          <div className="setting-icon">
            <Sun />
          </div>
          <h3>Appearance</h3>
          <p>
            Choose the global application theme. All modules use centralized CSS variables.
          </p>
          <div className="theme-options">
            <button
              type="button"
              className={!dark ? 'chosen' : ''}
              onClick={() => setDark(false)}
            >
              <Sun /> Light
            </button>
            <button
              type="button"
              className={dark ? 'chosen' : ''}
              onClick={() => setDark(true)}
            >
              <Moon /> Dark
            </button>
          </div>
        </div>

        <div className="panel setting-card">
          <div className="setting-icon">
            <ShieldCheck />
          </div>
          <h3>Prototype information</h3>
          <p>
            This frontend uses local mock data. Authentication and permissions require
            backend enforcement before production.
          </p>
          <span className="status warning">Demo environment</span>
        </div>
      </div>
    </>
  );
}

function MobilePage({
  records,
  role,
  notify,
}: {
  records: Record<string, Row[]>;
  role: RoleName;
  notify: (s: string) => void;
}) {
  const [tab, setTab] = useState('Today');
  const deliveries = scopeRowsForRole(records['Delivery Scheduling'] || [], role);

  return (
    <div className="mobile-demo-wrap">
      <div className="page-heading">
        <div>
          <div className="eyebrow">FIELD OPERATIONS / ANDROID CONCEPT</div>
          <h1>Mobile operations</h1>
          <p>Mobile-first delivery and field staff experience preview.</p>
        </div>
      </div>

      <div className="phone">
        <div className="phone-top">
          <span>9:41</span>
          <span>●●● ▰</span>
        </div>
        <div className="phone-brand">
          <div className="brand-mark">AQ</div>
          <div>
            <b>Al-Qaswaa</b>
            <small>Field operations</small>
          </div>
          <Bell size={19} />
        </div>
        <div className="phone-greeting">
          <small>GOOD MORNING</small>
          <h2>Today's deliveries</h2>
          <p>Your assignments are ready.</p>
        </div>
        <div className="phone-stats">
          <div>
            <b>{deliveries.length}</b>
            <small>Assigned</small>
          </div>
          <div>
            <b>1</b>
            <small>Completed</small>
          </div>
          <div>
            <b>{Math.max(0, deliveries.length - 1)}</b>
            <small>Pending</small>
          </div>
        </div>
        <div className="phone-tabs">
          {['Today', 'Upcoming', 'Completed'].map((t) => (
            <button
              type="button"
              key={t}
              className={tab === t ? 'active' : ''}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {deliveries.map((d, i) => (
          <div className="delivery-card" key={d.id ?? i}>
            <div className="delivery-top">
              <b>{d.delivery}</b>
              <Status value={tab === 'Completed' ? 'Delivered' : d.status} />
            </div>
            <h4>{d.retailer}</h4>
            <p>
              <CalendarDays size={14} />
              {d.date} · {d.window}
            </p>
            <div className="delivery-bottom">
              <span>Driver assignment · {d.driver || 'Rashid Khan'}</span>
              <button
                type="button"
                onClick={() => notify('Delivery details opened in mobile preview')}
              >
                Details <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          className="confirm-delivery"
          onClick={() => notify('Delivery confirmation saved in demo preview')}
        >
          <CheckCircle2 size={17} /> Confirm delivery
        </button>
        <div className="phone-nav">
          <span className="selected">
            <LayoutDashboard />
            Home
          </span>
          <span>
            <Truck />
            Deliveries
          </span>
          <span>
            <Users />
            Retailers
          </span>
          <span>
            <Settings />
            More
          </span>
        </div>
      </div>
    </div>
  );
}

export default App;