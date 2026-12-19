// Builds 3 months of realistic dummy data (customers, suppliers, invoices, payments,
// purchases, credit notes, freight and expenses) for one business.
// Every row id starts with "DEMO-", so running it again replaces the old demo data.
type Row = Record<string, any>;
type Records = Record<string, Row[]>;

const r2 = (n: number) => Math.round(n * 100) / 100;
const iso = (d: Date) => d.toLocaleDateString('en-CA');
const isDemo = (r: Row) => String(r.id).startsWith('DEMO-');

// Same numbers every time, so the demo always looks the same
function rng(seed = 20261219) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

const CATALOG = [
  { name: 'OPC 53 Grade Cement', brand: 'UltraTech', category: 'Cement', unit: 'Bag', hsn: '25232910', gst: 28, buy: 345, sell: 395, open: 3000, w: 50 },
  { name: 'PPC Cement', brand: 'UltraTech', category: 'Cement', unit: 'Bag', hsn: '25232910', gst: 28, buy: 320, sell: 368, open: 3000, w: 50 },
  { name: 'TMT Steel 8mm', brand: 'Tata Tiscon', category: 'Steel', unit: 'MT', hsn: '72142090', gst: 18, buy: 57500, sell: 63800, open: 12 },
  { name: 'TMT Steel 12mm', brand: 'Tata Tiscon', category: 'Steel', unit: 'MT', hsn: '72142090', gst: 18, buy: 56000, sell: 62500, open: 15 },
  { name: 'TMT Steel 16mm', brand: 'Tata Tiscon', category: 'Steel', unit: 'MT', hsn: '72142090', gst: 18, buy: 55500, sell: 61800, open: 12 },
  { name: 'Wall Putty 20kg', brand: 'Birla White', category: 'Putty', unit: 'Bag', hsn: '32141000', gst: 18, buy: 390, sell: 455, open: 600, w: 20 },
];

const CUSTOMERS = [
  ['Al Noor Building Materials', 'Retailer', 'Imran Khan', '9876543210', 'Mumbai', 'Maharashtra', '400008', 2500000],
  ['Modern Construction Co.', 'Contractor', 'Farhan Shaikh', '9822011223', 'Thane', 'Maharashtra', '400601', 4000000],
  ['Shree Ganesh Traders', 'Retailer', 'Rahul Sharma', '9876500111', 'Pune', 'Maharashtra', '411037', 1500000],
  ['Maharashtra Build Mart', 'Retailer', 'Amit Patil', '9823456789', 'Pimpri-Chinchwad', 'Maharashtra', '411018', 2000000],
  ['Royal Construction', 'Contractor', 'Sahil Khan', '9765432108', 'Pune', 'Maharashtra', '411045', 4000000],
  ['Om Sai Enterprises', 'Retailer', 'Vikram Jadhav', '9890123456', 'Nashik', 'Maharashtra', '422001', 1200000],
  ['Sunrise Developers', 'Contractor', 'Neha Kulkarni', '9970011223', 'Navi Mumbai', 'Maharashtra', '400703', 3500000],
  ['Patil Hardware & Cement', 'Retailer', 'Sanjay Patil', '9881122334', 'Kalyan', 'Maharashtra', '421301', 1500000],
  ['Bhiwandi Steel Centre', 'Wholesaler', 'Mohd. Arif', '9867788990', 'Bhiwandi', 'Maharashtra', '421302', 3000000],
  ['Skyline Infra Projects', 'Contractor', 'Rohit Deshmukh', '9923344556', 'Mumbai', 'Maharashtra', '400072', 4000000],
  ['Gupta Building Supplies', 'Retailer', 'Anil Gupta', '9892233445', 'Vasai', 'Maharashtra', '401201', 1000000],
  ['Karnataka Cement Depot', 'Wholesaler', 'Manoj Rao', '9845012345', 'Bengaluru', 'Karnataka', '560058', 2500000],
] as const;

const SUPPLIERS = [
  ['UltraTech Depot', 'Wholesaler', 'Prakash Nair', '9811000001', 'Bhiwandi'],
  ['Tata Steel Authorised Dealer', 'Wholesaler', 'Kiran Mehta', '9811000002', 'Navi Mumbai'],
  ['Birla White Distributor', 'Wholesaler', 'Suresh Iyer', '9811000003', 'Thane'],
  ['FastTrack Logistics', 'Transporter', 'Nadeem Qureshi', '9811223344', 'Bhiwandi'],
] as const;

// Demo staff. Everyone signs in with the 10 digit mobile number and the password Staff@123
const STAFF_PASSWORD_HASH = 'dfd48f36338aa36228ebb9e204bba6b4e18db0b623e25c458901edc831fb18e9';
const STAFF = [
  { name: 'Zaid Siddiqui', phone: '9100000001', dept: 'Sales', own: true, perms: { Products: 'v', Inventory: 'v', 'Business Partners': 'vce', 'Quotation / Estimate': 'vc', 'Sales Orders': 'vce', Payments: 'vc', 'Credit Notes': 'v', 'Retailer Visits': 'vce', 'Stock Requests': 'vc' } },
  { name: 'Imran Sheikh', phone: '9100000002', dept: 'Sales', own: true, perms: { Products: 'v', Inventory: 'v', 'Business Partners': 'vce', 'Quotation / Estimate': 'vc', 'Sales Orders': 'vce', Payments: 'vc', 'Retailer Visits': 'vce', 'Stock Requests': 'vc' } },
  { name: 'Saima Qureshi', phone: '9100000003', dept: 'Store', own: false, perms: { Products: 'vce', Brands: 'vce', Inventory: 'vcex', 'Stock Transfers': 'vc', 'Stock Requests': 'vce', Procurement: 'v' } },
  { name: 'Rashid Khan', phone: '9100000004', dept: 'Logistics', own: false, perms: { 'Delivery Scheduling': 'v', 'Dispatch Tracking': 've', Transportation: 'v' } },
] as const;

const DRIVERS = [['Rashid Khan', 'MH 04 DK 4821', 'FastTrack Logistics'], ['Omar Ali', 'MH 43 AB 1938', 'Own Fleet'], ['Sameer Shaikh', 'MH 05 FG 7720', 'FastTrack Logistics']];

export function seedThreeMonths(records: Records, businessId: unknown, ownerEmail: string, ownerName: string, days = 92): Records {
  const rand = rng();
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
  const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
  const base = { businessId };
  const owner = { ownerEmail, createdBy: ownerName };

  // Remove an earlier demo run, keep the user's own rows
  const clean = (k: string) => (records[k] || []).filter((r) => !isDemo(r));
  const out: Records = { ...records };

  // Shop (all sales and purchases happen here)
  const shops = (records.Shops || []).filter((s) => s.businessId === businessId);
  let shop = shops[0];
  const newShops: Row[] = [];
  if (!shop) { shop = { id: 'DEMO-SHOP-1', name: 'Main Depot', address: 'Plot 14, MIDC', city: 'Bhiwandi', phone: '9876500001', status: 'Active', ...base }; newShops.push(shop); }
  const location = `Shop: ${shop.name}`;

  // Parties
  const customers: Row[] = CUSTOMERS.map((c, i) => ({
    id: `DEMO-C${i + 1}`, name: c[0], partyType: 'Customer', type: c[1], contactPerson: c[2], phone: c[3], city: c[4], state: c[5], pincode: c[6],
    creditLimit: c[7], outstanding: 0, email: `${c[2].split(' ')[0].toLowerCase()}@example.com`, salesRep: ownerName, status: 'Active', ...base, ownerEmail,
  }));
  const suppliers: Row[] = SUPPLIERS.map((s, i) => ({
    id: `DEMO-S${i + 1}`, name: s[0], partyType: 'Supplier', type: s[1], contactPerson: s[2], phone: s[3], city: s[4], state: 'Maharashtra',
    creditLimit: 0, outstanding: 0, status: 'Active', ...base, ownerEmail,
  }));
  const existingNames = new Set((records['Business Partners'] || []).filter((p) => !isDemo(p) && p.businessId === businessId).map((p) => String(p.name).toLowerCase()));
  const newParties = [...customers, ...suppliers].filter((p) => !existingNames.has(p.name.toLowerCase()));
  // A real party with the same name is used as is
  const partyFor = (p: Row) => (records['Business Partners'] || []).find((x) => !isDemo(x) && x.businessId === businessId && String(x.name).toLowerCase() === p.name.toLowerCase()) || p;
  const cust = customers.map(partyFor);
  const supp = suppliers.map(partyFor);

  // Staff accounts. Sales staff look after their own customers; the owner keeps the rest
  const staffUsers: Row[] = STAFF.map((u, i) => ({
    id: `DEMO-U${i + 1}`, name: u.name, phone: u.phone, email: `${u.name.split(' ')[0].toLowerCase()}.demo@example.com`, role: 'Staff', status: 'Active',
    passwordHash: STAFF_PASSWORD_HASH, ownerEmail, businessId, locations: location, permissions: { ...u.perms }, department: u.dept, ownRecordsOnly: u.own,
  }));
  const sellers = staffUsers.filter((u) => u.ownRecordsOnly);
  const repOf = (c: Row) => {
    const i = Math.max(0, cust.findIndex((x) => x === c)) % (sellers.length + 1);
    return i === sellers.length ? { ownerEmail, createdBy: ownerName, name: ownerName } : { ownerEmail: sellers[i].email, createdBy: sellers[i].name, name: sellers[i].name };
  };
  newParties.forEach((p) => {
    if (p.partyType !== 'Customer') return;
    const rep = repOf(cust.find((c) => c.id === p.id) || p);
    p.ownerEmail = rep.ownerEmail; p.salesRep = rep.name;
  });

  // Items
  const haveItem = new Set((records.Products || []).filter((p) => !isDemo(p) && (!p.businessId || p.businessId === businessId)).map((p) => String(p.name).toLowerCase()));
  const products = CATALOG.filter((c) => !haveItem.has(c.name.toLowerCase())).map((c, i) => ({
    id: `DEMO-P${i + 1}`, name: c.name, code: c.name.replace(/[^A-Z0-9]/gi, '').slice(0, 8).toUpperCase(), category: c.category, brand: c.brand, unit: c.unit,
    ...(c.w ? { bagWeightKg: c.w } : {}), hsnCode: c.hsn, gstRate: c.gst, rate: c.sell, status: 'Active', ...base,
  }));

  // Walk through the days
  const start = new Date(); start.setHours(12, 0, 0, 0); start.setDate(start.getDate() - days);
  const stock: Record<string, number> = Object.fromEntries(CATALOG.map((c) => [c.name, c.open]));
  const sales: Row[] = [], procurement: Row[] = [], payments: Row[] = [], notes: Row[] = [], freight: Row[] = [], expenses: Row[] = [], visits: Row[] = [], schedule: Row[] = [], tracking: Row[] = [];
  let inv = 1000, bill = 0, pay = 0, cn = 0, dlv = 1000, vis = 0;
  const sellRate = (c: typeof CATALOG[number]) => r2(c.sell * (0.98 + rand() * 0.05));

  for (let d = 0; d <= days; d++) {
    const day = new Date(start); day.setDate(start.getDate() + d);
    const date = iso(day), dow = day.getDay(), dom = day.getDate();

    // Purchases: restock when low
    CATALOG.forEach((c) => {
      const low = c.unit === 'MT' ? 6 : c.w === 20 ? 150 : 900;
      if (stock[c.name] < low && dow !== 0) {
        const qty = c.unit === 'MT' ? between(12, 20) : c.w === 20 ? between(300, 500) : between(1500, 2500);
        const supplier = supp[c.category === 'Steel' ? 1 : c.category === 'Putty' ? 2 : 0];
        const rate = r2(c.buy * (0.99 + rand() * 0.03)), id = `DEMO-PB-${++bill}`;
        const total = r2(qty * rate * (1 + c.gst / 100));
        procurement.push({ id: `${id}-1`, billId: id, reference: `UT/${day.getFullYear()}/${String(bill).padStart(4, '0')}`, type: 'Company Procurement', supplier: supplier.name,
          date, product: c.name, brand: c.brand, unit: c.unit, gstRate: c.gst, quantity: qty, rate, total, location, status: 'Received', stockApplied: true, ...base, ...owner });
        expenses.push({ id: `DEMO-EXP-${id}`, billId: id, date, category: 'Purchase', amount: total, mode: 'Purchase bill', location, description: `Purchase bill - ${supplier.name}`, status: 'Approved', ...base });
        stock[c.name] += qty;
        // Suppliers are paid part-way within a week
        const paidNow = Math.round(total * (0.5 + rand() * 0.5) / 100) * 100;
        payments.push({ id: `DEMO-PAY-${++pay}`, kind: 'paid', partyId: supplier.id, partyName: supplier.name, billId: id, amount: paidNow, mode: pick(['Bank transfer', 'Cheque']),
          date: iso(new Date(day.getTime() + between(1, 6) * 86400000)), location, note: `Bill ${id}`, createdBy: ownerName, ...base });
      }
    });

    // Monthly costs
    if (dom === 1) expenses.push({ id: `DEMO-EXP-RENT-${date}`, category: 'Rent', date, amount: 45000, mode: 'Bank transfer', description: 'Main depot monthly rent', location, status: 'Approved', ...base });
    if (dom === 5) expenses.push({ id: `DEMO-EXP-SAL-${date}`, category: 'Salary', date, amount: 98000, mode: 'Bank transfer', description: 'Staff and driver salaries', location, status: 'Approved', ...base });
    if (dom === 10) expenses.push({ id: `DEMO-EXP-ELEC-${date}`, category: 'Electricity', date, amount: between(11000, 14500), mode: 'Bank transfer', description: 'Warehouse utility bill', location, status: 'Approved', ...base });
    if (dow === 6) expenses.push({ id: `DEMO-EXP-FUEL-${date}`, category: 'Fuel', date, amount: between(5500, 8200), mode: 'UPI', description: 'Delivery fleet refuelling', location, status: 'Approved', ...base });

    // Invoices: busy weekdays, quiet Sundays
    const count = dow === 0 ? between(0, 1) : dow === 6 ? between(1, 3) : between(2, 4);
    for (let n = 0; n < count; n++) {
      const customer = pick(cust);
      const rep = repOf(customer);
      const big = ['Contractor', 'Wholesaler'].includes(customer.type);
      const lines = Array.from(new Set(Array.from({ length: between(1, big ? 3 : 2) }, () => pick(CATALOG))));
      const orderId = `SO-${day.getFullYear()}-${++inv}`;
      const rows = lines.map((c, i) => {
        const qty = c.unit === 'MT' ? (big ? between(2, 8) : between(1, 3)) : c.w === 20 ? between(20, 80) : big ? between(150, 600) : between(40, 250);
        const ok = Math.min(qty, Math.floor(stock[c.name]));
        return { c, qty: ok, i };
      }).filter((l) => l.qty > 0);
      if (!rows.length) { inv--; continue; }
      const carry = big && rand() < 0.6 ? between(1500, 4500) : 0;
      const charges = carry ? [{ label: 'Transport charges', amount: carry, gstRate: 18 }] : [];
      const chargesTotal = r2(carry * 1.18);
      const age = days - d;
      const status = age > 6 ? (rand() < 0.03 ? 'Cancelled' : 'Delivered') : age > 2 ? pick(['Dispatched', 'Delivered']) : pick(['Approved', 'Approved', 'Dispatched']);
      const dueDays = pick([0, 7, 15, 30]);
      let invoiceTotal = 0;
      const saleRows: Row[] = rows.map((l, idx) => {
        const rate = sellRate(l.c), taxable = r2(l.qty * rate), gstAmount = r2(taxable * l.c.gst / 100);
        const total = r2(taxable + gstAmount + (idx === 0 ? chargesTotal : 0));
        invoiceTotal += total;
        if (status !== 'Cancelled') stock[l.c.name] = r2(stock[l.c.name] - l.qty);
        return { id: `DEMO-${orderId}-${idx + 1}`, order: orderId, orderId, partnerId: customer.id, partnerName: customer.name, retailer: customer.name, date,
          product: l.c.name, brand: l.c.brand, category: l.c.category, specification: '', quantity: l.qty, unit: l.c.unit, rate, gstRate: l.c.gst, hsnCode: l.c.hsn,
          taxableAmount: taxable, gstAmount, total, location, poNumber: rand() < 0.3 ? `PO-${between(1000, 9999)}` : '',
          dueDate: iso(new Date(day.getTime() + dueDays * 86400000)), invoiceNote: dueDays ? `Payment due in ${dueDays} days` : 'Paid on delivery',
          status, stockApplied: true, items: rows.length, salesRep: rep.name, ...base, ownerEmail: rep.ownerEmail, createdBy: rep.createdBy,
          dispatchedQuantity: ['Dispatched', 'Delivered'].includes(status) ? l.qty : 0, deliveredQuantity: status === 'Delivered' ? l.qty : 0,
          ...(idx === 0 ? { charges, chargesTotal } : {}) };
      });
      invoiceTotal = r2(invoiceTotal);
      // Payment: full at once, part now / rest later, or left on credit
      const roll = rand();
      let received = 0;
      if (status !== 'Cancelled') {
        const mode = pick(['Cash', 'UPI', 'Bank transfer', 'Cheque']);
        if (roll < 0.45) received = invoiceTotal;
        else if (roll < 0.7) received = Math.round(invoiceTotal * (0.3 + rand() * 0.5) / 100) * 100;
        if (received > 0) payments.push({ id: `DEMO-PAY-${++pay}`, kind: 'received', partyId: customer.id, partyName: customer.name, amount: received, mode, date, location, note: orderId, createdBy: rep.createdBy, ...base });
        const left = r2(invoiceTotal - received);
        if (left > 0 && age > 20 && rand() < 0.7) {
          const settle = rand() < 0.6 ? left : Math.round(left * 0.5 / 100) * 100;
          payments.push({ id: `DEMO-PAY-${++pay}`, kind: 'received', partyId: customer.id, partyName: customer.name, amount: settle, mode: pick(['Bank transfer', 'UPI', 'Cheque']),
            date: iso(new Date(day.getTime() + between(8, Math.min(age - 1, 25)) * 86400000)), location, note: orderId, createdBy: rep.createdBy, ...base });
          received += settle;
        }
      }
      saleRows[0].receivedAmount = received;
      sales.push(...saleRows);

      // Freight, delivery schedule and dispatch records for dispatched or delivered orders
      if (['Dispatched', 'Delivered'].includes(status)) {
        const [driver, vehicle, transporter] = pick(DRIVERS);
        freight.push({ id: `DEMO-TR-${++dlv}`, vehicle, transporter, delivery: `DLV-${dlv}`, order: orderId, driver, assignedTo: driver, date,
          freight: between(2500, 6500), status: status === 'Delivered' ? 'Completed' : 'In Transit', location, ...base });
        const first = rows[0], qty = first.qty;
        schedule.push({ id: `DEMO-DS-${dlv}`, delivery: `DLV-${dlv}`, order: orderId, retailer: customer.name, date, window: pick(['09:00–12:00', '12:00–15:00', '15:00–18:00']),
          driver, assignedTo: driver, vehicle, status: status === 'Delivered' ? 'Delivered' : 'In Transit', location, ...base });
        const short = status === 'Delivered' && rand() < 0.08 ? Math.max(1, Math.round(qty * 0.04)) : 0;
        tracking.push({ id: `DEMO-DT-${dlv}`, reference: `DSP-${dlv}`, delivery: `DLV-${dlv}`, order: orderId, retailer: customer.name, date,
          deliveryAddress: `${customer.city}, ${customer.state}`, ordered: qty, dispatched: qty, delivered: status === 'Delivered' ? qty - short : 0, short,
          driver, assignedTo: driver, vehicle, status: status === 'Delivered' ? 'Delivered' : 'In Transit', location, ...base });
      }
      // Occasional short delivery -> credit note
      if (status === 'Delivered' && rand() < 0.06) {
        notes.push({ id: `DEMO-CN-${++cn}`, noteNo: `CN-${String(cn).padStart(4, '0')}`, date: iso(new Date(day.getTime() + 2 * 86400000)), partyId: customer.id, partyName: customer.name,
          order: orderId, amount: between(1500, 9000), reason: 'Short delivery', source: 'Short delivery', location, status: 'Issued', createdBy: ownerName, ...base });
      }
    }
  }

  // Retailer visits: each sales person visits their customers every 2-5 weeks.
  // The last two customers are never visited, so the "not visited in 30+ days" list has entries
  const PURPOSES = ['Order collection', 'Payment collection', 'Delivery follow-up', 'Complaint / feedback', 'Relationship visit'];
  cust.slice(0, -2).forEach((c) => {
    const rep = repOf(c);
    for (let d = between(2, 12); d <= days + 14; d += between(14, 35)) {
      const day = new Date(start); day.setDate(start.getDate() + d);
      if (day.getDay() === 0) day.setDate(day.getDate() + 1);
      const future = d > days, missed = !future && rand() < 0.1;
      visits.push({ id: `DEMO-V-${++vis}`, date: iso(day), retailer: c.name, purpose: pick(PURPOSES),
        notes: future ? 'Planned follow-up visit' : missed ? 'Shop was closed' : pick(['Discussed next month requirement', 'Payment promised this week', 'Asked for better rate on cement', 'Happy with delivery', 'Wants credit limit increase']),
        nextVisit: iso(new Date(day.getTime() + between(14, 30) * 86400000)), status: future ? 'Planned' : missed ? 'Missed' : 'Completed',
        location, ownerEmail: rep.ownerEmail, createdBy: rep.createdBy, salesRep: rep.name, ...base });
    }
  });

  // Closing stock follows the day-by-day movement
  const inventory = CATALOG.map((c, i) => ({
    id: `DEMO-INV-${i + 1}`, product: c.name, brand: c.brand, category: c.category, unit: c.unit, hsnCode: c.hsn, gstRate: c.gst, price: c.buy, location,
    quantity: r2(stock[c.name]), status: stock[c.name] <= (c.unit === 'MT' ? 6 : c.w === 20 ? 150 : 900) ? 'Low Stock' : 'In Stock', ...base,
  }));
  const demoNames = new Set(CATALOG.map((c) => c.name.toLowerCase()));
  const keepInventory = (records.Inventory || []).filter((r) => !(r.businessId === businessId && r.location === location && demoNames.has(String(r.product).toLowerCase())));

  out.Shops = [...(records.Shops || []), ...newShops];
  out['Business Partners'] = [...clean('Business Partners'), ...newParties];
  out.Products = [...clean('Products'), ...products];
  out.Inventory = [...keepInventory.filter((r) => !isDemo(r)), ...inventory];
  out['Sales Orders'] = [...clean('Sales Orders'), ...sales];
  out.Procurement = [...clean('Procurement'), ...procurement];
  out.Payments = [...clean('Payments'), ...payments];
  out['Credit Notes'] = [...clean('Credit Notes'), ...notes];
  out.Transportation = [...clean('Transportation'), ...freight];
  out.Expenses = [...clean('Expenses'), ...expenses];
  out['User Management'] = [...clean('User Management'), ...staffUsers];
  out['Retailer Visits'] = [...clean('Retailer Visits'), ...visits];
  out['Delivery Scheduling'] = [...clean('Delivery Scheduling'), ...schedule];
  out['Dispatch Tracking'] = [...clean('Dispatch Tracking'), ...tracking];
  return out;
}