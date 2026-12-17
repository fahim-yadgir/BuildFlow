import { PARTY_TYPES, isCustomer, isSupplier } from '../services/parties';
import { INDIAN_STATES } from '../services/partners';
import { LayoutDashboard, Package, Truck, ShoppingCart, Users, Wallet, ChartNoAxesCombined, Settings, Smartphone } from 'lucide-react';
import { type RoleName, getRolePolicy, PARTNER_TYPES } from '../rbac/rbac';
import { roles } from '../data/mockData';
import { ctx } from './ctx';

// Field schemas, labels, dropdown options and row scoping shared by the module pages
export type Row = Record<string, any>;

export const CURRENCY_FIELDS = new Set([
  'amount',
  'total',
  'freight',
  'minPrice',
  'rate',
  'creditLimit',
  'outstanding',
  'receivable',
  'payable',
  'purchaseTotal',
  'paidTotal',
  'available',
]);

export const NUMERIC_FIELDS = new Set([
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

export const iconFor = (label: string) =>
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

export const money = (n: number) =>
  new Intl.NumberFormat('en-AE', {
    style: 'currency',
    currency: 'AED',
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

export const STATUS_OPTIONS: Record<string, string[]> = {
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

export const SCHEMA: Record<string, string[]> = {
  Products: ['name', 'code', 'category', 'brand', 'unit', 'hsnCode', 'gstRate', 'minPrice', 'rate', 'description', 'status'],
  Categories: ['name', 'description', 'status'],
  Procurement: ['reference', 'date', 'supplier', 'product', 'brand', 'unit', 'quantity', 'rate', 'total', 'status'],
  Inventory: ['product', 'brand', 'category', 'hsnCode', 'gstRate', 'unit', 'quantity', 'price', 'status'],
  'Sales Orders': ['order', 'date', 'retailer', 'product', 'quantity', 'rate', 'total', 'status'],
  'Quotation / Estimate': ['reference', 'date', 'customer', 'validUntil', 'amount', 'status'],
  'Dispatch Tracking': ['reference', 'date', 'order', 'retailer', 'deliveryAddress', 'ordered', 'delivered', 'driver', 'status'],
  Shops: ['name', 'address', 'city', 'phone', 'manager', 'status'],
  Godowns: ['name', 'address', 'city', 'capacity', 'manager', 'status'],
  'Business Partners': ['name', 'partyType', 'type', 'contactPerson', 'phone', 'email', 'gstNumber', 'pan', 'address', 'city', 'state', 'pincode', 'creditLimit', 'outstanding', 'status'],
  'User Management': ['name', 'email', 'phone', 'role', 'locations', 'status'],
};

// Table columns when the full form has more fields than fit on screen
export const TABLE_COLUMNS: Record<string, string[]> = {
  Categories: ['name', 'description', 'status'],
  Products: ['name', 'code', 'category', 'brand', 'unit', 'minPrice', 'rate', 'stockAt', 'stock', 'status'],
  'Business Partners': ['name', 'partyType', 'type', 'phone', 'gstNumber', 'city', 'creditLimit', 'receivable', 'payable', 'status'],
};
export const CATEGORY_LABELS: Record<string, string> = { name: 'Category name', description: 'Description' };
export const PRODUCT_LABELS: Record<string, string> = { name: 'Product name', code: 'Product code / SKU', category: 'Category', brand: 'Brand', unit: 'Unit of measure', hsnCode: 'HSN code', gstRate: 'GST rate (%)', minPrice: 'Minimum selling price', rate: 'Selling price', description: 'Description' };
export const INVENTORY_LABELS: Record<string, string> = { hsnCode: 'HSN / SAC code', gstRate: 'GST rate (%)', price: 'Inventory unit cost' };
export const PARTNER_LABELS: Record<string, string> = {
  name: 'Customer / business name', contactPerson: 'Contact person', phone: 'Mobile number', email: 'Email',
  gstNumber: 'GST number (GSTIN)', pan: 'PAN number', address: 'Address', city: 'City', state: 'State', pincode: 'Pincode',
  partyType: 'Customer / Supplier', type: 'Category', stockAt: 'Location', creditLimit: 'Credit limit', outstanding: 'Opening balance', receivable: 'To receive', payable: 'To pay', purchaseTotal: 'Total purchase', paidTotal: 'Paid',
};
export const labelOf = (title: string, k: string) =>
  (title === 'Categories' && CATEGORY_LABELS[k]) || (title === 'Products' && PRODUCT_LABELS[k]) || (title === 'Business Partners' && PARTNER_LABELS[k]) || (title === 'Inventory' && INVENTORY_LABELS[k]) || COLUMN_LABELS[k] || k.replace(/([A-Z])/g, ' $1');
export const OPTIONAL_FIELDS: Record<string, string[]> = {
  '*': ['email', 'phone'],
  'Business Partners': ['email', 'phone', 'contactPerson', 'gstNumber', 'pan', 'pincode', 'creditLimit', 'outstanding'],
  Products: ['hsnCode', 'gstRate', 'minPrice', 'rate', 'description'],
};
export const isOptional = (title: string, k: string) => (OPTIONAL_FIELDS[title] ?? OPTIONAL_FIELDS['*']).includes(k);
export const WIDE_FIELDS = ['address'];
export const FIELD_PROPS: Record<string, Record<string, any>> = {
  gstNumber: { maxLength: 15, placeholder: '27ABCDE1234F1Z5' },
  hsnCode: { maxLength: 8, placeholder: 'Enter HSN / SAC code' },
  gstRate: { placeholder: 'Enter GST percentage (e.g. 5, 12, 18, 28)' },
  pan: { maxLength: 10, placeholder: 'ABCDE1234F' },
  pincode: { maxLength: 6, inputMode: 'numeric', placeholder: '421301' },
};

// Modules whose records belong to one shop or godown
export const LOCATION_MODULES = ['Procurement', 'Inventory', 'Sales Orders', 'Delivery Scheduling', 'Dispatch Planning', 'Dispatch Tracking', 'Transportation', 'Expenses'];
export const COLUMN_LABELS: Record<string, string> = { retailer: 'customer', order: 'bill no' };
export const splitLocations = (v: unknown) => String(v || '').split(' | ').filter(Boolean);

export function optionsFor(title: string, key: string, role: RoleName): string[] | undefined {
  if (key === 'location') return ctx.locationOptions;
  if (title === 'Products' && key === 'category') return ['', ...ctx.productCategoryOptions, '__ADD_NEW__'];
  if (title === 'Products' && key === 'brand') return ['', ...ctx.productBrandOptions, '__ADD_NEW__'];
  if (title === 'Products' && key === 'unit') return ['', ...ctx.productUnitOptions, '__ADD_NEW__'];
  if (title === 'Business Partners' && key === 'state') return ['', ...INDIAN_STATES];
  if (title === 'Procurement' && key === 'supplier') return ctx.supplierOptions;
  if (title === 'Sales Orders' && key === 'retailer') return ctx.customerOptions;
  if (title === 'Quotation / Estimate' && key === 'customer') return ctx.customerOptions;
  if (title === 'Sales Orders' && key === 'product') return [...new Set(ctx.businessStock.map((r) => String(r.product)))];
  if (key === 'role') return role === 'Super Admin' ? ['Administrator'] : roles.filter((r) => r !== 'Administrator' && (r as string) !== 'Super Admin');
  if (key === 'status' && STATUS_OPTIONS[title]) return STATUS_OPTIONS[title];
  if (key === 'partyType' && title === 'Business Partners')
    return role === 'Purchase Staff' ? PARTY_TYPES.slice(1) : role === 'Sales Staff' ? [PARTY_TYPES[0], PARTY_TYPES[2]] : role === 'Transport Staff' ? [PARTY_TYPES[1]] : PARTY_TYPES;
  if (key === 'type' && title === 'Business Partners')
    return PARTNER_TYPES[role] ?? ['Retailer', 'Wholesaler', 'Contractor', 'Architect', 'Broker', 'Transporter'];
  return undefined;
}

export function scopeRowsForRole(rows: Row[], role: RoleName): Row[] {
  const policy = getRolePolicy(role);
  const types = PARTNER_TYPES[role];
  if (types) rows = rows.filter((r) => !('phone' in r) || (types.includes(r.type)
    && (role !== 'Purchase Staff' || isSupplier(r)) && (role !== 'Sales Staff' || isCustomer(r))));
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