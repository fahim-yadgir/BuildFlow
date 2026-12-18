import { unitChoices, unitFactor, round3 } from '../../services/units';
import { PAYMENT_MODES } from '../../services/ledger';
import { isCustomer } from '../../services/parties';
import { printBill, loadSeller, sellerForShop } from '../../services/printBill';
import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { applyBills } from '../../services/stock';
import './billing.css';

type Row = Record<string, any>;
type OrderStatus = 'Approved' | 'Partly Dispatched' | 'Dispatched' | 'Delivered' | 'Cancelled' | 'Pending' | 'Confirmed' | 'Draft' | 'Accepted';

type Partner = {
  id: string | number;
  name: string;
  type: string;
  phone: string;
  city: string;
  creditLimit: number;
  outstanding: number;
};

type Product = {
  id: string | number;
  inventoryId: string | number;
  name: string;
  category: string;
  brand: string;
  specification: string;
  unit: string;
  stock: number;
  rate: number;
  bagWeightKg?: number;
  gstRate: number;
  hsnCode: string;
  location: string;
};

type OrderItem = {
  productId: string | number;
  inventoryId: string | number;
  productName: string;
  category: string;
  brand: string;
  specification: string;
  unit: string;
  quantity: number;
  rate: number;
  gstRate: number;
  hsnCode: string;
  stock: number;
  location: string;
};

type SalesOrder = {
  id: string;
  date: string;
  partnerId: string | number;
  partnerName: string;
  items: OrderItem[];
  subtotal: number;
  total: number;
  status: OrderStatus;
  dispatchedQuantity: number;
  deliveredQuantity: number;
};

type BillingProps = {
  shops?: Row[];
  quote?: boolean;
  onConvert?: (rows: Row[]) => void;
  customers?: Row[];
  products?: Row[];
  pricing?: Row[];
  stock?: Row[];
  locations?: string[];
  bills?: Row[];
  allBills?: Row[];
  business?: string;
  businessKey?: string;
  stamp?: Row;
  canRegister?: boolean;
  canCreate?: boolean;
  canDelete?: boolean;
  canConvert?: boolean;
  notify?: (message: string) => void;
  onSave?: (stock: Row[], bills: Row[], payment?: Row) => void;
};

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const today = () => new Date().toISOString().slice(0, 10);
const same = (a: unknown, b: unknown) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const text = (value: unknown) => String(value ?? '').trim();
const escapeHtml = (value: unknown) => {
  const replacements: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\'": "&#39;",
  };
  return text(value).replace(/[&<>"\']/g, (char) => replacements[char] || char);
};

function statusForRows(rows: Row[]): OrderStatus {
  const status = text(rows[0]?.status || 'Approved');
  if (['Partly Dispatched', 'Dispatched', 'Delivered', 'Cancelled', 'Pending', 'Confirmed', 'Draft', 'Accepted'].includes(status)) return status as OrderStatus;
  return 'Approved';
}

function toOrderItems(rows: Row[]): OrderItem[] {
  return rows
    .filter((row) => row.product && Number(row.quantity) > 0)
    .map((row) => ({
      productId: row.productId ?? row.inventoryId ?? row.id,
      inventoryId: row.inventoryId ?? row.id,
      productName: text(row.product),
      category: text(row.category),
      brand: text(row.brand),
      specification: text(row.specification || row.code),
      unit: text(row.unit),
      quantity: Number(row.quantity) || 0,
      rate: Number(row.rate) || 0,
      gstRate: Number(row.gstRate) || 0,
      hsnCode: text(row.hsnCode),
      stock: Number(row.stock) || 0,
      location: text(row.location),
    }));
}

export default function Billing({
  shops = [],
  quote = false,
  onConvert,
  customers = [],
  products: productMaster = [],
  pricing = [],
  stock = [],
  locations = [],
  allBills = [],
  business = '',
  businessKey = '',
  stamp,
  canRegister = false,
  canCreate = true,
  canDelete = true,
  canConvert = true,
  notify,
  onSave,
}: BillingProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const docName = quote ? 'Quotation' : 'Invoice';
  const fallbackSeller = loadSeller(businessKey, business);
  // The printed header comes from the shop the bill is made for
  const shopFor = (shopName: unknown) => shops.find((s) => `Shop: ${s.name}` === shopName);
  const sellerFor = (shopName: unknown) => sellerForShop(shopFor(shopName), fallbackSeller);

  const partners = useMemo<Partner[]>(() => customers
    .filter((customer) => customer.status !== 'Inactive' && isCustomer(customer))
    .map((customer) => ({
      id: customer.id,
      name: text(customer.name),
      type: text(customer.type || 'Retailer'),
      phone: text(customer.phone || customer.mobile),
      city: text(customer.city),
      creditLimit: Number(customer.creditLimit) || 0,
      outstanding: Number(customer.outstanding) || 0,
    }))
    .filter((customer) => customer.name), [customers]);

  // Bills are made only for shops. Staff receive just their assigned locations
  const inventoryLocations = useMemo(() => locations.filter((name) => name.startsWith('Shop: ')), [locations]);

  const [selectedLocation, setSelectedLocation] = useState(() => inventoryLocations[0] || '');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | number | ''>('');
  const [partnerSearch, setPartnerSearch] = useState('');
  const [orderDate, setOrderDate] = useState(today());
  // Extra charges such as delivery or loading, set by the shop for each bill
  const [charges, setCharges] = useState<{ label: string; amount: string; gstRate: string }[]>([]);
  const [poNumber, setPoNumber] = useState('');
  const [dueDays, setDueDays] = useState(quote ? '15' : '7');
  const [items, setItems] = useState<OrderItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | number | ''>('');
  const [quantity, setQuantity] = useState<number | ''>('');
  const [entryUnit, setEntryUnit] = useState('');
  const [invoiceNote, setInvoiceNote] = useState('');
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [screen, setScreen] = useState<'list' | 'form'>('list');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');

  // Keep the selected location valid if the inventory list changes.
  useEffect(() => {
    if (inventoryLocations.length && !inventoryLocations.includes(selectedLocation)) {
      setSelectedLocation(inventoryLocations[0]);
      setSelectedProductId('');
    }
  }, [inventoryLocations, selectedLocation]);

  // Return from Business Partners with the newly created customer selected.
  useEffect(() => {
    const state = location.state as { selectCustomerId?: string | number } | null;
    if (!state?.selectCustomerId) return;
    const customer = customers.find((row) => String(row.id) === String(state.selectCustomerId));
    if (!customer) return;
    setSelectedPartnerId(customer.id);
    setPartnerSearch(text(customer.name));
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate, customers]);

  const inventoryProducts = useMemo<Product[]>(() => {
    return stock
      .filter((row) => same(row.location, selectedLocation) && (quote || Number(row.quantity) > 0))
      .map((row) => {
        const master = productMaster.find((product) =>
          same(product.name, row.product) && (!row.brand || !product.brand || same(product.brand, row.brand))
        );
        const price = pricing.find((entry) =>
          same(entry.product, row.product) && (!entry.brand || same(entry.brand, row.brand))
        );
        return {
          id: row.id,
          inventoryId: row.id,
          name: text(row.product),
          category: text(row.category || master?.category),
          brand: text(row.brand || master?.brand),
          specification: text(row.specification || master?.specification || master?.code),
          unit: text(row.unit || master?.unit),
          bagWeightKg: Number(master?.bagWeightKg) || 0,
          stock: Number(row.quantity) || 0,
          rate: Number(price?.rate ?? master?.rate ?? row.price) || 0,
          gstRate: Number(row.gstRate ?? master?.gstRate) || 0,
          hsnCode: text(row.hsnCode || master?.hsnCode || master?.code),
          location: text(row.location),
        };
      });
  }, [stock, productMaster, pricing, selectedLocation, quote]);

  const selectedPartner = partners.find((partner) => String(partner.id) === String(selectedPartnerId));
  const selectedProduct = inventoryProducts.find((product) => String(product.id) === String(selectedProductId));
  const filteredPartners = partners.filter((partner) =>
    `${partner.name} ${partner.type} ${partner.phone} ${partner.city}`.toLowerCase().includes(partnerSearch.toLowerCase())
  );

  const orderGroups = useMemo<SalesOrder[]>(() => {
    const groups = new Map<string, Row[]>();
    allBills.forEach((row) => {
      if ((quote && !row.product) || (row.location && !locations.includes(row.location))) return;
      const key = text(row.order || row.orderId || row.id);
      if (!key) return;
      groups.set(key, [...(groups.get(key) || []), row]);
    });
    return [...groups.entries()].map(([id, rows]) => {
      const lineItems = toOrderItems(rows);
      const total = rows.reduce((sum, row) => sum + (Number(row.total) || (Number(row.quantity) || 0) * (Number(row.rate) || 0) * (1 + (Number(row.gstRate) || 0) / 100)), 0);
      return {
        id,
        date: text(rows[0]?.date || today()),
        partnerId: rows[0]?.partnerId ?? rows[0]?.customerId ?? '',
        partnerName: text(rows[0]?.retailer || rows[0]?.partnerName || rows[0]?.customer || 'Customer'),
        items: lineItems,
        subtotal: total,
        total,
        status: statusForRows(rows),
        dispatchedQuantity: rows.reduce((sum, row) => sum + (Number(row.dispatchedQuantity) || 0), 0),
        deliveredQuantity: rows.reduce((sum, row) => sum + (Number(row.deliveredQuantity) || 0), 0),
      };
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [allBills, locations]);

  const cleanCharges = charges.filter((c) => c.label.trim() && Number(c.amount) > 0).map((c) => ({ label: c.label.trim(), amount: Number(c.amount), gstRate: Number(c.gstRate) || 0 }));
  const chargesTaxable = cleanCharges.reduce((sum, c) => sum + c.amount, 0);
  const chargesGst = cleanCharges.reduce((sum, c) => sum + (c.amount * c.gstRate) / 100, 0);
  const chargesTotal = Math.round((chargesTaxable + chargesGst) * 100) / 100;
  const taxableTotal = useMemo(() => items.reduce((sum, item) => sum + item.quantity * item.rate, 0) + chargesTaxable, [items, chargesTaxable]);
  const gstTotal = useMemo(() => items.reduce((sum, item) => sum + (item.quantity * item.rate * item.gstRate) / 100, 0) + chargesGst, [items, chargesGst]);
  const grandTotal = taxableTotal + gstTotal;
  // The bill being edited is already part of the outstanding amount
  const editingTotal = editingOrderId
    ? allBills.filter((row) => same(row.order || row.orderId, editingOrderId)).reduce((sum, row) => sum + (Number(row.total) || 0), 0)
    : 0;
  const availableCredit = selectedPartner ? selectedPartner.creditLimit - selectedPartner.outstanding + editingTotal : 0;
  const [received, setReceived] = useState('');
  const [mode, setMode] = useState(PAYMENT_MODES[0]);
  const paidNow = quote || editingOrderId ? 0 : Number(received) || 0;
  const due = Math.round((grandTotal - paidNow) * 100) / 100;
  const creditValid = !selectedPartner || ['Architect', 'Broker'].includes(selectedPartner.type) || due <= 0 || due <= availableCredit;
  
  const getEditingReturnQuantity = (inventoryId: string | number) => {
    if (!editingOrderId) return 0;
    return allBills
      .filter((row) => same(row.order || row.orderId, editingOrderId) && same(row.inventoryId ?? row.id, inventoryId) && row.status !== 'Cancelled')
      .reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
  };

  const stockValid = items.every((item) => {
    const inventoryRow = stock.find((entry) => String(entry.id) === String(item.inventoryId));
    if (!inventoryRow) return false;
    const alreadyInDraft = items
      .filter((draftItem) => String(draftItem.inventoryId) === String(item.inventoryId))
      .reduce((sum, draftItem) => sum + draftItem.quantity, 0);
    return alreadyInDraft <= (Number(inventoryRow.quantity) || 0) + getEditingReturnQuantity(item.inventoryId);
  });

  const showMessage = (value: string, type: 'success' | 'error' = 'success') => {
    setMessage(value);
    setMessageType(type);
    if (type === 'success') notify?.(value);
  };

  const openCustomerRegistration = () => {
    navigate('/partners', {
      state: {
        addCustomer: true,
        returnTo: quote ? '/quotations' : '/sales',
        prefillName: partnerSearch.trim(),
      },
    });
  };

  const resetForm = () => {
    setSelectedPartnerId('');
    setPartnerSearch('');
    setOrderDate(today());
    setItems([]);
    setSelectedProductId('');
    setQuantity('');
    setInvoiceNote('');
    setEditingOrderId(null);
    setReceived('');
    setCharges([]);
    setPoNumber('');
    setDueDays(quote ? '15' : '7');
  };

  const handleProductChange = (id: string) => {
    setSelectedProductId(id);
    setEntryUnit('');
    // Selling price is sourced from Pricing Management; no manual rate field is shown.
  };

  const addItem = () => {
    if (!selectedProduct) return showMessage('Please select a product from the selected inventory location.', 'error');
    // Entered in Bag or MT, saved in the item's own unit so stock and rate stay consistent
    const selectedQuantity = round3(Number(quantity) * unitFactor(selectedProduct, entryUnit));
    const sellingRate = selectedProduct.rate;
    if (!Number.isFinite(selectedQuantity) || selectedQuantity <= 0) {
      return showMessage('Enter a valid quantity.', 'error');
    }
    if (!(sellingRate > 0)) {
      return showMessage('Selling price is not configured. Add it in Pricing Management before billing this product.', 'error');
    }
    const alreadyAdded = items.filter((item) => String(item.inventoryId) === String(selectedProduct.inventoryId)).reduce((sum, item) => sum + item.quantity, 0);
    const available = selectedProduct.stock + getEditingReturnQuantity(selectedProduct.inventoryId);
    if (!quote && alreadyAdded + selectedQuantity > available) {
      return showMessage(`Only ${Math.max(0, available - alreadyAdded)} ${selectedProduct.unit} is available.`, 'error');
    }
    const newItem: OrderItem = {
      productId: selectedProduct.id,
      inventoryId: selectedProduct.inventoryId,
      productName: selectedProduct.name,
      category: selectedProduct.category,
      brand: selectedProduct.brand,
      specification: selectedProduct.specification,
      unit: selectedProduct.unit,
      quantity: selectedQuantity,
      rate: sellingRate,
      gstRate: selectedProduct.gstRate,
      hsnCode: selectedProduct.hsnCode,
      stock: selectedProduct.stock,
      location: selectedProduct.location,
    };
    setItems((current) => [...current, newItem]);
    setSelectedProductId('');
    setQuantity('');
    setEntryUnit('');
    showMessage(entryUnit && entryUnit !== selectedProduct.unit ? `Added ${selectedQuantity} ${selectedProduct.unit} (${quantity} ${entryUnit})` : 'Product added to sales order.');
  };

  const removeItem = (index: number) => setItems((current) => current.filter((_, i) => i !== index));

  const rowsForOrder = (orderId: string) => allBills.filter((row) =>
    same(row.order || row.orderId || row.id, orderId)
  );

  const commitOrderRows = (nextOrderRows: Row[], orderId: string, payment?: Row) => {
    if (!onSave) {
      showMessage('Billing is not connected to ERP save. Check the onSave property in App.tsx.', 'error');
      return false;
    }
    const previousRows = rowsForOrder(orderId);
    const retainedRows = allBills.filter((row) => !previousRows.some((previous) => String(previous.id) === String(row.id)));
    const nextAllBills = [...retainedRows, ...nextOrderRows];
    // A quotation never changes stock
    const result = quote ? { stock, bills: nextAllBills } : applyBills(stock, allBills, nextAllBills);
    onSave(result.stock, result.bills, payment);
    return true;
  };

  const saveOrder = () => {
    if (!canCreate && !editingOrderId) return showMessage('Your role does not permit creating invoices.', 'error');
    if (!selectedPartner) return showMessage('Please select a customer / business partner.', 'error');
    if (!items.length) return showMessage('Add at least one product.', 'error');
    if (items.some((item) => !(item.rate > 0))) return showMessage('Selling price is missing in Pricing Management for one or more products.', 'error');
    if (!quote && !stockValid) return showMessage('Stock validation failed. Check the available inventory quantity.', 'error');
    if (!quote && !creditValid) return showMessage('Customer credit limit exceeded.', 'error');
    if (!stamp?.businessId && !businessKey) return showMessage('Business information is missing. Cannot save this order.', 'error');

    if (charges.some((c) => (c.label.trim() || c.amount) && !(c.label.trim() && Number(c.amount) > 0))) return showMessage('Each additional charge needs a name and an amount.', 'error');
    const dueDate = new Date(new Date(orderDate).getTime() + (Number(dueDays) || 0) * 86400000).toISOString().slice(0, 10);
    const orderId = editingOrderId || `${quote ? 'QT' : 'SO'}-${Date.now()}`;
    const nextRows = items.map((item, index) => ({
      id: `${orderId}-${index + 1}`,
      order: orderId,
      orderId,
      partnerId: selectedPartner.id,
      partnerName: selectedPartner.name,
      retailer: selectedPartner.name,
      date: orderDate,
      productId: item.productId,
      inventoryId: item.inventoryId,
      product: item.productName,
      brand: item.brand,
      category: item.category,
      specification: item.specification,
      quantity: item.quantity,
      unit: item.unit,
      rate: item.rate,
      gstRate: item.gstRate,
      hsnCode: item.hsnCode,
      taxableAmount: item.quantity * item.rate,
      gstAmount: (item.quantity * item.rate * item.gstRate) / 100,
      total: item.quantity * item.rate * (1 + item.gstRate / 100) + (index === 0 ? chargesTotal : 0),
      location: item.location,
      businessId: stamp?.businessId ?? businessKey,
      ownerEmail: stamp?.ownerEmail,
      createdBy: stamp?.createdBy,
      salesRep: stamp?.salesRep,
      invoiceNote,
      poNumber,
      dueDate,
      ...(index === 0 ? { charges: cleanCharges, chargesTotal, receivedAmount: paidNow } : {}),
      status: quote ? 'Draft' : 'Approved',
      stockApplied: false,
      items: items.length,
    }));

    if (paidNow < 0 || due < -0.009) return showMessage('Received amount cannot be more than the invoice total.', 'error');
    const payment = paidNow > 0
      ? { id: `PAY-${Date.now()}`, kind: 'received', partyId: selectedPartner.id, partyName: selectedPartner.name, amount: paidNow, mode, date: orderDate, location: nextRows[0].location, note: orderId, createdBy: stamp?.createdBy }
      : undefined;

    if (commitOrderRows(nextRows, orderId, payment)) {
      showMessage(`${docName} ${editingOrderId ? 'updated' : 'created'}.`);
      resetForm();
      setScreen('list');
    }
  };

  const editOrder = (order: SalesOrder) => {
    if (['Partly Dispatched', 'Dispatched', 'Delivered', 'Cancelled'].includes(order.status)) {
      return showMessage('This order cannot be edited in its current status.', 'error');
    }
    if (!order.items.length) return showMessage('This older sales order has no item-level inventory details and cannot be edited here.', 'error');
    setEditingOrderId(order.id);
    setScreen('form');
    setSelectedPartnerId(order.partnerId);
    setPartnerSearch(order.partnerName);
    setInvoiceNote(text(allBills.find((row) => same(row.order || row.orderId, order.id))?.invoiceNote));
    setOrderDate(order.date);
    const head = allBills.find((row) => same(row.order || row.orderId, order.id) && row.charges) || allBills.find((row) => same(row.order || row.orderId, order.id));
    setCharges((head?.charges || []).map((c: Row) => ({ label: String(c.label), amount: String(c.amount), gstRate: String(c.gstRate ?? 0) })));
    setPoNumber(text(head?.poNumber));
    setDueDays(head?.dueDate ? String(Math.max(0, Math.round((new Date(head.dueDate).getTime() - new Date(order.date).getTime()) / 86400000))) : quote ? '15' : '7');
    setItems(order.items.map((item) => ({ ...item })));
    setSelectedLocation(order.items[0]?.location || selectedLocation);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    if (status === 'Cancelled' && !canDelete) return showMessage('Your role does not permit cancelling sales orders.', 'error');
    const currentRows = rowsForOrder(orderId);
    if (!currentRows.length) return showMessage('Order records were not found.', 'error');
    const updatedRows = currentRows.map((row) => ({ ...row, status }));
    if (commitOrderRows(updatedRows, orderId)) showMessage(status === 'Cancelled' ? 'Order cancelled and stock restored.' : `Order marked as ${status.toLowerCase()}.`);
  };

  const printOrder = (order: SalesOrder) => {
    const rows = rowsForOrder(order.id);
    const customer: Row = customers.find((c) => String(c.id) === String(order.partnerId)) || {};
    printBill(rows.map((row) => ({
      ...row, quote, order: order.id, retailer: order.partnerName,
      customerAddress: [customer.address, customer.city, customer.pincode].filter(Boolean).join(', '),
      gstNumber: customer.gstNumber, customerState: customer.state,
      hsn: row.hsnCode, detail: [row.brand, row.specification].filter(Boolean).join(' '),
    })), sellerFor(rows[0]?.location));
  };

  return (
    <div className="billing-page">
      <div className="billing-heading">
        <div>
          <span className="billing-eyebrow">SALES MANAGEMENT</span>
          <h1>{screen === 'list' ? (quote ? 'Quotations' : 'Sales Invoices') : `${editingOrderId ? 'Edit' : 'Create'} ${docName}`}</h1>
          <p>{screen === 'list' ? 'View, print and manage customer invoices.' : 'Create a customer invoice using registered parties and available inventory.'}</p>
        </div>
        {screen === 'list' ? (
          <button className="btn btn-primary" disabled={!canCreate} onClick={() => { resetForm(); setScreen('form'); }}>+ Create {docName}</button>
        ) : (
          <button className="btn btn-light" onClick={() => { resetForm(); setScreen('list'); }}>Back to list</button>
        )}
      </div>

      {message && <div className={`billing-message ${messageType}`}><span>{message}</span><button onClick={() => setMessage('')}>×</button></div>}

      {screen === 'list' ? (
        <>
          <section className="invoice-kpi-grid">
            <div className="invoice-kpi"><span>Total</span><strong>{orderGroups.length}</strong></div>
            <div className="invoice-kpi"><span>Total value</span><strong>{money(orderGroups.reduce((sum, order) => sum + order.total, 0))}</strong></div>
            <div className="invoice-kpi"><span>{quote ? 'Open' : 'Pending'}</span><strong>{orderGroups.filter((order) => ['Draft', 'Pending', 'Confirmed', 'Approved'].includes(order.status)).length}</strong></div>
            <div className="invoice-kpi"><span>{quote ? 'Converted' : 'Delivered'}</span><strong>{orderGroups.filter((order) => order.status === (quote ? 'Accepted' : 'Delivered')).length}</strong></div>
          </section>
          <section className="billing-section orders-section">
            <div className="section-heading"><span className="section-number">01</span><div><h2>{docName} Register</h2><p>All customer invoices recorded in this business.</p></div></div>
            <div className="invoice-list-toolbar">
              <input value={invoiceSearch} onChange={(event) => setInvoiceSearch(event.target.value)} placeholder="Search invoice, customer or status" aria-label="Search invoices" />
              <span>{orderGroups.filter((order) => `${order.id} ${order.partnerName} ${order.status}`.toLowerCase().includes(invoiceSearch.toLowerCase())).length} invoices</span>
            </div>
            <div className="billing-table-wrap"><table className="billing-table"><thead><tr><th>{docName} No.</th><th>Date</th><th>Customer</th><th>Amount</th><th>Items</th><th>Status</th><th>Actions</th></tr></thead><tbody>
              {orderGroups.filter((order) => `${order.id} ${order.partnerName} ${order.status}`.toLowerCase().includes(invoiceSearch.toLowerCase())).map((order) => <tr key={order.id}><td><strong>{order.id}</strong></td><td>{order.date}</td><td>{order.partnerName}</td><td>{money(order.total)}</td><td>{order.items.length}</td><td><span className={`status-pill ${order.status.toLowerCase().replaceAll(' ', '-')}`}>{order.status}</span></td><td><div className="order-actions">
                <button onClick={() => printOrder(order)}>Print</button>
                {quote && order.status === 'Draft' && <><button onClick={() => editOrder(order)}>Edit</button>{canConvert && <button onClick={() => onConvert?.(rowsForOrder(order.id))}>Convert to Invoice</button>}<button className="danger-link" onClick={() => updateOrderStatus(order.id, 'Cancelled')}>Cancel</button></>}
                {!quote && ['Approved', 'Pending', 'Confirmed'].includes(order.status) && <><button onClick={() => editOrder(order)}>Edit</button><button className="danger-link" onClick={() => updateOrderStatus(order.id, 'Cancelled')}>Cancel</button></>}
              </div></td></tr>)}
              {!orderGroups.length && <tr><td colSpan={7} className="empty-table">No invoices created yet. Select Create Bill to start.</td></tr>}
            </tbody></table></div>
          </section>
        </>
      ) : (
        <>
      <section className="billing-section">
        <div className="section-heading"><span className="section-number">01</span><div><h2>Shop Details</h2><p>These details print on the {docName.toLowerCase()}</p></div></div>
        <div className="business-details-grid"><div><label>Business Name</label><strong>{business || 'Business profile not configured'}</strong></div><div><label>Business ID</label><strong>{businessKey || text(stamp?.businessId) || '—'}</strong></div></div>
        {(() => {
          const shop = sellerFor(selectedLocation);
          const missing = !shopFor(selectedLocation) || !shop.gst || !shop.address;
          return (
            <div className="business-details-grid">
              <div><label>Printed as</label><strong>{shop.name || '—'}</strong></div>
              <div><label>GSTIN</label><strong>{shop.gst || '—'}</strong></div>
              <div><label>Address</label><strong>{shop.address || '—'}</strong></div>
              {missing && <div><label>Note</label><strong>Add the shop's GSTIN, address and logo in Shops.</strong></div>}
            </div>
          );
        })()}
      </section>

      <section className="billing-section">
        <div className="section-heading"><span className="section-number">02</span><div><h2>Customer / Business Partner</h2><p>Select a registered retailer, contractor, architect or broker</p></div></div>
        <div className="billing-form-grid">
          <div className="form-field">
            <label>Search Business Partner *</label>
            <input value={partnerSearch} onChange={(event) => { setPartnerSearch(event.target.value); setSelectedPartnerId(''); }} placeholder="Search by name, type, mobile or city" />
            {partnerSearch && !selectedPartner && <div className="partner-results">
              {filteredPartners.map((partner) => <button type="button" key={partner.id} onClick={() => { setSelectedPartnerId(partner.id); setPartnerSearch(partner.name); }}><strong>{partner.name}</strong><span>{partner.type} · {partner.city || '—'} · {partner.phone || '—'}</span></button>)}
              {!filteredPartners.length && <div className="partner-empty-state"><p>No matching customer found in this business.</p>{canRegister && <button type="button" className="btn btn-primary" onClick={openCustomerRegistration}>+ Add Customer / Business Partner</button>}</div>}
            </div>}
            {canRegister && <button type="button" className="btn btn-light" style={{ marginTop: 8 }} onClick={openCustomerRegistration}>+ Add New Customer</button>}
            {!partners.length && <small>No customers are registered for this business yet.</small>}
          </div>
          <div className="form-field"><label>Order Date *</label><input type="date" value={orderDate} onChange={(event) => setOrderDate(event.target.value)} /></div>
          <div className="form-field"><label>{quote ? 'Valid for (days)' : 'Payment due in (days)'}</label><input type="number" min="0" value={dueDays} onChange={(event) => setDueDays(event.target.value)} /></div>
          <div className="form-field"><label>PO number</label><input value={poNumber} onChange={(event) => setPoNumber(event.target.value)} /></div>
        </div>
        {selectedPartner && <div className="partner-summary">
          <div><label>Partner</label><strong>{selectedPartner.name}</strong><span>{selectedPartner.type} · {selectedPartner.city || '—'}</span></div>
          <div><label>Mobile</label><strong>{selectedPartner.phone || '—'}</strong></div>
          <div><label>Credit Limit</label><strong>{money(selectedPartner.creditLimit)}</strong></div>
          <div><label>Outstanding</label><strong>{money(selectedPartner.outstanding)}</strong></div>
          <div><label>Available Credit</label><strong>{money(availableCredit)}</strong></div>
        </div>}
      </section>

      <section className="billing-section">
        <div className="section-heading"><span className="section-number">03</span><div><h2>Product & Invoice Details</h2><p>Invoice amounts are calculated from Pricing Management; GST and HSN details come from Inventory.</p></div></div>
        <div className="product-entry-grid">
          <div className="form-field"><label>Inventory Location *</label><select value={selectedLocation} onChange={(event) => { setSelectedLocation(event.target.value); setSelectedProductId(''); }}><option value="">Select shop / godown</option>{inventoryLocations.map((name) => <option key={name} value={name}>{name}</option>)}</select></div>
          <div className="form-field product-select"><label>Inventory Product *</label><select value={selectedProductId} onChange={(event) => handleProductChange(event.target.value)}><option value="">Select product from inventory</option>{inventoryProducts.map((product) => <option key={product.id} value={String(product.id)}>{product.name} — {product.brand || 'No brand'} ({product.stock} {product.unit})</option>)}</select></div>
          <div className="form-field"><label>Quantity *</label><input type="number" min="0.001" step="0.001" value={quantity} placeholder="Enter quantity" onChange={(event) => setQuantity(event.target.value === '' ? '' : Number(event.target.value))} /></div>
          <div className="form-field"><label>Unit</label><select value={entryUnit || selectedProduct?.unit || ''} onChange={(event) => setEntryUnit(event.target.value)}>{unitChoices(selectedProduct).map((u) => <option key={u}>{u}</option>)}</select></div>
          <div className="form-field"><label>GST (%)</label><input value={selectedProduct && selectedProduct.gstRate > 0 ? `${selectedProduct.gstRate}%` : ''} readOnly placeholder="GST not configured in inventory" /></div>
          <button className="btn btn-primary add-product-btn" onClick={addItem}>+ Add Product</button>
        </div>

        {selectedProduct && <div className="product-info-strip">
          <span><b>Product:</b> {selectedProduct.name}</span><span><b>Brand:</b> {selectedProduct.brand || '—'}</span><span><b>Category:</b> {selectedProduct.category || '—'}</span><span><b>Specification / Code:</b> {selectedProduct.specification || '—'}</span><span><b>Location:</b> {selectedProduct.location || 'Unassigned'}</span><span><b>Available Stock:</b> {selectedProduct.stock} {selectedProduct.unit}</span><span><b>HSN/SAC:</b> {selectedProduct.hsnCode || '—'}</span><span><b>GST:</b> {selectedProduct.gstRate > 0 ? `${selectedProduct.gstRate}%` : 'Not configured'}</span>
        </div>}

        {!selectedLocation && <p className="empty-table">Select an inventory location to view its products.</p>}
        {selectedLocation && !inventoryProducts.length && <p className="empty-table">No available inventory products found at this location. Check that Inventory records have the correct business and location.</p>}

        <div className="billing-table-wrap"><table className="billing-table"><thead><tr><th>Product details</th><th>Category</th><th>Brand</th><th>Location</th><th>Quantity</th><th>GST</th><th>Invoice amount</th><th></th></tr></thead><tbody>
          {items.map((item, index) => <tr key={`${item.inventoryId}-${index}`}><td>{item.productName}</td><td>{item.category}</td><td>{item.brand}</td><td>{item.location || '—'}</td><td>{item.quantity} {item.unit}</td><td>{item.gstRate > 0 ? `${item.gstRate}%` : '—'}</td><td>{money(item.quantity * item.rate * (1 + item.gstRate / 100))}</td><td><button className="remove-btn" onClick={() => removeItem(index)} aria-label="Remove product">Remove</button></td></tr>)}
          {!items.length && <tr><td colSpan={8} className="empty-table">No products added. Select an inventory product above to begin.</td></tr>}
        </tbody></table></div>
      </section>

      <section className="billing-bottom-grid">
        <div className="billing-section">
          <div className="section-heading"><span className="section-number">+</span><div><h2>Additional Charges</h2><p>Delivery, loading or any other charge. Name and amount are yours to set</p></div></div>
          <datalist id="charge-names"><option value="Delivery charges" /><option value="Loading charges" /><option value="Unloading charges" /><option value="Packing charges" /><option value="Transport charges" /></datalist>
          {charges.map((c, i) => (
            <div className="billing-form-grid" key={i}>
              <div className="form-field"><label>Charge name</label><input list="charge-names" value={c.label} onChange={(event) => setCharges(charges.map((x, n) => (n === i ? { ...x, label: event.target.value } : x)))} /></div>
              <div className="form-field"><label>Amount</label><input type="number" min="0" step="0.01" value={c.amount} onChange={(event) => setCharges(charges.map((x, n) => (n === i ? { ...x, amount: event.target.value } : x)))} /></div>
              <div className="form-field"><label>GST %</label><select value={c.gstRate} onChange={(event) => setCharges(charges.map((x, n) => (n === i ? { ...x, gstRate: event.target.value } : x)))}>{['0', '5', '12', '18', '28'].map((g) => <option key={g}>{g}</option>)}</select></div>
              <button type="button" className="btn btn-light" onClick={() => setCharges(charges.filter((_, n) => n !== i))}>Remove</button>
            </div>
          ))}
          <button type="button" className="btn btn-light" onClick={() => setCharges([...charges, { label: '', amount: '', gstRate: '0' }])}>+ Add charge</button>
        </div>
        <div className="billing-section"><div className="section-heading"><span className="section-number">04</span><div><h2>Validation</h2><p>Checks before order approval</p></div></div><div className="validation-list">
          <div><span>Product price configuration</span><strong className={items.every((item) => item.rate > 0) ? 'valid' : 'invalid'}>{items.length && items.every((item) => item.rate > 0) ? 'Passed' : 'Pending'}</strong></div>
          <div><span>Inventory availability</span><strong className={stockValid ? 'valid' : 'invalid'}>{stockValid ? 'Passed' : 'Failed'}</strong></div>
          <div><span>Partner credit availability</span><strong className={creditValid ? 'valid' : 'invalid'}>{creditValid ? 'Passed' : 'Failed'}</strong></div>
        </div></div>
        <div className="billing-section order-summary"><div className="section-heading"><span className="section-number">05</span><div><h2>Order Summary</h2><p>Sales order value</p></div></div>
          <div className="summary-row"><span>Product lines</span><strong>{items.length}</strong></div><div className="summary-row"><span>Taxable amount</span><strong>{money(taxableTotal)}</strong></div><div className="summary-row"><span>GST</span><strong>{money(gstTotal)}</strong></div>{chargesTotal > 0 && <div className="summary-row"><span>Additional charges (with GST)</span><strong>{money(chargesTotal)}</strong></div>}<div className="summary-total"><span>{docName} Total</span><strong>{money(grandTotal)}</strong></div>{!quote && !editingOrderId && <>
            <div className="form-field"><label>Amount received now</label><input type="number" min="0" step="0.01" value={received} onChange={(event) => setReceived(event.target.value)} /></div>
            <div className="form-field"><label>Payment mode</label><select value={mode} onChange={(event) => setMode(event.target.value)}>{PAYMENT_MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
            <div className="summary-row"><span>Balance due</span><strong>{money(due)}</strong></div>
          </>}
          <div className="form-field invoice-note-field"><label>Custom invoice note</label><input value={invoiceNote} onChange={(event) => setInvoiceNote(event.target.value)} placeholder="Add delivery terms, remarks or payment note" /></div><p className="summary-note">GST is calculated using each product's GST percentage saved in Inventory.</p><button className="btn btn-primary save-order-btn" onClick={saveOrder} disabled={!canCreate && !editingOrderId}>{`${editingOrderId ? 'Update' : 'Create'} ${docName}`}</button>
        </div>
      </section>
        </>
      )}
    </div>
  );
}