export const roles = ['Owner', 'Staff'] as const;

export const navGroups: Array<{
  title: string;
  items: Array<[string, string]>;
}> = [
  { title: 'GENERAL', items: [['Dashboard', '/']] },
  { title: 'PARTIES', items: [['Business Partners', '/partners']] },
  {
    title: 'ITEMS',
    items: [
      ['Products', '/products'],
      ['Stock Transfers', '/stock-transfers'],
      ['Stock Requests', '/stock-requests'],
    ],
  },
  {
    title: 'SALES',
    items: [
      ['Quotation / Estimate', '/quotations'],
      ['Sales Orders', '/sales'],
      ['Credit Notes', '/credit-notes'],
      ['Payments', '/payments'],
      ['Retailer Visits', '/visits'],
    ],
  },
  { title: 'PURCHASE', items: [['Procurement', '/procurement']] },
  {
    title: 'ACCOUNTS',
    items: [
      ['Credit Management', '/credit'],
      ['Expenses', '/expenses'],
    ],
  },
  {
    title: 'LOGISTICS',
    items: [
      ['Dispatch Planning', '/dispatch'],
      ['Delivery Scheduling', '/schedule'],
      ['Dispatch Tracking', '/tracking'],
      ['Transportation', '/transport'],
    ],
  },
  {
    title: 'REPORTS',
    items: [['Reports & Analytics', '/reports']],
  },
  {
    title: 'ADMINISTRATION',
    items: [
      ['Shops', '/shops'],
      ['Godowns', '/godowns'],
      ['User Management', '/users'],
    ],
  },
  {
    title: 'PROFILE',
    items: [
      ['My Profile', '/profile'],
      ['Settings', '/settings'],
    ],
  },
];

export interface ActivityItem {
  id: number;
  action: string;
  module: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  time: string;
}

export const initialActivities: ActivityItem[] = [
  {
    id: 1,
    action: 'Created Sales Order SO-2026-0088 (₹18,450)',
    module: 'Sales Orders',
    actorName: 'Zaid Siddiqui',
    actorEmail: 'staff@alqaswaa.com',
    actorRole: 'Staff',
    time: 'Today, 09:40 AM',
  },
  {
    id: 2,
    action: 'Updated delivery status for DLV-1042 (MH 04 DK 4821)',
    module: 'Dispatch Tracking',
    actorName: 'Zaid Siddiqui',
    actorEmail: 'staff@alqaswaa.com',
    actorRole: 'Staff',
    time: 'Today, 08:55 AM',
  },
  {
    id: 3,
    action: 'Logged Company PO-2026-0142 for 1,200 bags OPC 53 Cement',
    module: 'Procurement',
    actorName: 'Business Owner',
    actorEmail: 'owner@alqaswaa.com',
    actorRole: 'Owner',
    time: 'Yesterday, 04:15 PM',
  },
  {
    id: 4,
    action: 'Flagged Low Stock alert on Wall Putty 20kg (180 bags)',
    module: 'Inventory',
    actorName: 'Zaid Siddiqui',
    actorEmail: 'staff@alqaswaa.com',
    actorRole: 'Staff',
    time: 'Yesterday, 02:10 PM',
  },
];

export const initialRecords: Record<string, any[]> = {
  Products: [
    {
      id: 1,
      name: 'OPC 53 Grade Cement',
      code: 'CEM-OPC53',
      category: 'Cement',
      brand: 'UltraTech',
      unit: 'Bag',
      bagWeightKg: 50,
      hsnCode: '25232910',
      gstRate: 28,
      rate: 395,
      status: 'Active',
    },
    {
      id: 2,
      name: 'TMT Steel 12mm',
      code: 'STL-TMT12',
      category: 'Steel',
      brand: 'Tata Tiscon',
      unit: 'MT',
      diameter: '12mm',
      hsnCode: '72142090',
      gstRate: 18,
      rate: 62500,
      status: 'Active',
    },
    {
      id: 3,
      name: 'Wall Putty 20kg',
      code: 'PUT-20',
      category: 'Putty',
      brand: 'Birla White',
      unit: 'Bag',
      bagWeightKg: 20,
      hsnCode: '32141000',
      gstRate: 18,
      rate: 455,
      status: 'Active',
    },
  ],

  Categories: [
    { id: 1, name: 'Cement', description: 'Cement products (MT & Bag tracking)', status: 'Active' },
    { id: 2, name: 'Steel', description: 'Steel TMT bars (diameter & scrap tracking)', status: 'Active' },
    { id: 3, name: 'Putty', description: 'Wall putty and finishing materials', status: 'Active' },
  ],

  'Units of Measure': [
    { id: 1, name: 'Bag', symbol: 'bag' },
    { id: 2, name: 'Metric Ton', symbol: 'MT' },
    { id: 3, name: 'Kilogram', symbol: 'kg' },
    { id: 4, name: 'Piece', symbol: 'pcs' },
  ],

  Brands: [
    { id: 1, name: 'UltraTech', type: 'Cement', status: 'Active' },
    { id: 2, name: 'Tata Tiscon', type: 'Steel', status: 'Active' },
    { id: 3, name: 'Birla White', type: 'Putty', status: 'Active' },
  ],

  'Business Partners': [
    {
      id: 1,
      name: 'Al Noor Building Materials',
      partyType: 'Customer',
      type: 'Retailer',
      contactPerson: 'Imran Khan',
      phone: '9876543210',
      city: 'Mumbai',
      state: 'Maharashtra',
      creditLimit: 500000,
      outstanding: 42000,
      ownerEmail: 'staff@alqaswaa.com',
      salesRep: 'Zaid Siddiqui',
      status: 'Active',
    },
    {
      id: 2,
      name: 'Modern Construction Co.',
      partyType: 'Customer',
      type: 'Contractor',
      contactPerson: 'Farhan Shaikh',
      phone: '9822011223',
      city: 'Thane',
      state: 'Maharashtra',
      creditLimit: 250000,
      outstanding: 18500,
      ownerEmail: 'owner@alqaswaa.com',
      salesRep: 'Business Owner',
      status: 'Active',
    },
    {
      id: 3,
      name: 'FastTrack Logistics',
      partyType: 'Supplier',
      type: 'Transporter',
      contactPerson: 'Nadeem Qureshi',
      phone: '9811223344',
      city: 'Bhiwandi',
      state: 'Maharashtra',
      creditLimit: 0,
      outstanding: 0,
      ownerEmail: 'owner@alqaswaa.com',
      status: 'Active',
    },
  ],

  'Pricing Management': [
    {
      id: 1,
      product: 'OPC 53 Grade Cement',
      brand: 'UltraTech',
      rate: 395,
      unit: 'Bag',
    },
    {
      id: 2,
      product: 'TMT Steel 12mm',
      brand: 'Tata Tiscon',
      rate: 62500,
      unit: 'MT',
    },
    {
      id: 3,
      product: 'Wall Putty 20kg',
      brand: 'Birla White',
      rate: 455,
      unit: 'Bag',
    },
  ],

  Procurement: [
    {
      id: 1,
      reference: 'PO-2026-0142',
      type: 'Company Procurement',
      supplier: 'UltraTech Depot',
      date: '2026-12-10',
      product: 'OPC 53 Grade Cement',
      brand: 'UltraTech',
      quantity: 1200,
      unit: 'Bag',
      rate: 345,
      total: 414000,
      ownerEmail: 'owner@alqaswaa.com',
      createdBy: 'Business Owner',
      status: 'Received',
    },
    {
      id: 2,
      reference: 'PO-2026-0141',
      type: 'Depot Procurement (Self)',
      supplier: 'Main Depot',
      date: '2026-12-08',
      product: 'TMT Steel 12mm',
      brand: 'Tata Tiscon',
      quantity: 18,
      unit: 'MT',
      rate: 56000,
      total: 1008000,
      ownerEmail: 'owner@alqaswaa.com',
      createdBy: 'Business Owner',
      status: 'Received',
    },
  ],

  Inventory: [
    {
      id: 1,
      product: 'OPC 53 Grade Cement',
      brand: 'UltraTech',
      category: 'Cement',
      unit: 'Bag',
      hsnCode: '25232910',
      gstRate: 28,
      quantity: 4820,
      price: 345,
      status: 'In Stock',
    },
    {
      id: 2,
      product: 'TMT Steel 12mm',
      brand: 'Tata Tiscon',
      category: 'Steel',
      unit: 'MT',
      hsnCode: '72142090',
      gstRate: 18,
      quantity: 36.5,
      price: 56000,
      status: 'In Stock',
    },
    {
      id: 3,
      product: 'Wall Putty 20kg',
      brand: 'Birla White',
      category: 'Putty',
      unit: 'Bag',
      hsnCode: '32141000',
      gstRate: 18,
      quantity: 180,
      price: 390,
      status: 'Low Stock',
    },
  ],

  'Sales Orders': [
    {
      id: 1,
      order: 'SO-2026-0088',
      retailer: 'Al Noor Building Materials',
      date: '2026-12-12',
      product: 'OPC 53 Grade Cement',
      quantity: 500,
      unit: 'Bag',
      rate: 395,
      gstRate: 28,
      items: 1,
      total: 252800,
      ownerEmail: 'staff@alqaswaa.com',
      salesRep: 'Zaid Siddiqui',
      status: 'Approved',
    },
    {
      id: 2,
      order: 'SO-2026-0087',
      retailer: 'Modern Construction Co.',
      date: '2026-12-11',
      product: 'TMT Steel 12mm',
      quantity: 12,
      unit: 'MT',
      rate: 62500,
      gstRate: 18,
      items: 1,
      total: 885000,
      ownerEmail: 'owner@alqaswaa.com',
      salesRep: 'Business Owner',
      status: 'Pending',
    },
  ],

  'Quotation / Estimate': [],

  'Delivery Scheduling': [
    {
      id: 1,
      delivery: 'DLV-1042',
      order: 'SO-2026-0088',
      retailer: 'Al Noor Building Materials',
      date: '2026-12-17',
      window: '09:00–12:00',
      driver: 'Rashid Khan',
      assignedTo: 'Rashid Khan',
      vehicle: 'MH 04 DK 4821',
      status: 'Scheduled',
    },
    {
      id: 2,
      delivery: 'DLV-1041',
      order: 'SO-2026-0087',
      retailer: 'Modern Construction Co.',
      date: '2026-12-17',
      window: '13:00–16:00',
      driver: 'Omar Ali',
      assignedTo: 'Omar Ali',
      vehicle: 'MH 43 AB 1938',
      status: 'Scheduled',
    },
  ],

  'Dispatch Planning': [
    {
      id: 1,
      order: 'SO-2026-0088',
      retailer: 'Al Noor Building Materials',
      required: '500 Bag',
      available: '4,820 Bag',
      credit: '₹4,58,000',
      date: '2026-12-17',
      driver: 'Rashid Khan',
      vehicle: 'MH 04 DK 4821',
      status: 'Ready',
    },
    {
      id: 2,
      order: 'SO-2026-0087',
      retailer: 'Modern Construction Co.',
      required: '12 MT',
      available: '36.5 MT',
      credit: '₹2,31,500',
      date: '2026-12-17',
      driver: 'Omar Ali',
      vehicle: 'MH 43 AB 1938',
      status: 'Review',
    },
  ],

  'Dispatch Tracking': [
    {
      id: 1,
      reference: 'DSP-0521',
      delivery: 'DLV-1042',
      order: 'SO-2026-0088',
      retailer: 'Al Noor Building Materials',
      date: '2026-12-17',
      ordered: 500,
      dispatched: 500,
      delivered: 480,
      short: 20,
      driver: 'Rashid Khan',
      assignedTo: 'Rashid Khan',
      vehicle: 'MH 04 DK 4821',
      status: 'In Transit',
    },
    {
      id: 2,
      reference: 'DSP-0520',
      delivery: 'DLV-1041',
      order: 'SO-2026-0087',
      retailer: 'Modern Construction Co.',
      date: '2026-12-16',
      ordered: 12,
      dispatched: 12,
      delivered: 12,
      short: 0,
      driver: 'Omar Ali',
      assignedTo: 'Omar Ali',
      vehicle: 'MH 43 AB 1938',
      status: 'Delivered',
    },
  ],

  Transportation: [
    {
      id: 1,
      vehicle: 'MH 04 DK 4821',
      transporter: 'FastTrack Logistics',
      delivery: 'DLV-1042',
      driver: 'Rashid Khan',
      date: '2026-12-17',
      freight: 4500,
      status: 'In Transit',
    },
    {
      id: 2,
      vehicle: 'MH 43 AB 1938',
      transporter: 'Own Fleet',
      delivery: 'DLV-1041',
      driver: 'Omar Ali',
      date: '2026-12-16',
      freight: 3200,
      status: 'Completed',
    },
  ],

  'Credit Management': [],

  Expenses: [
    {
      id: 1,
      category: 'Fuel',
      date: '2026-12-12',
      amount: 6800,
      mode: 'UPI',
      description: 'Delivery fleet refuelling',
    },
    {
      id: 2,
      category: 'Electricity',
      date: '2026-12-10',
      amount: 12500,
      mode: 'Bank transfer',
      description: 'Warehouse utility bill',
    },
    {
      id: 3,
      category: 'Rent',
      date: '2026-12-01',
      amount: 45000,
      mode: 'Bank transfer',
      description: 'Main depot monthly rent',
    },
  ],

  'Stock Adjustments': [],
  'Stock Transfers': [],
  'Stock Requests': [],
  'Scrap Inventory': [],
  'Retailer Visits': [],
  'Activity Log': [],
  Payments: [],
  Shops: [{ id: 1, name: 'Main Depot', address: 'Plot 14, MIDC', city: 'Bhiwandi', phone: '9876500001', status: 'Active' }],
  Godowns: [],
  'User Management': [],
};

const DEMO_BUSINESS_ID = 1;
const DEMO_LOCATION = 'Shop: Main Depot';

const locationModules = [
  'Procurement',
  'Inventory',
  'Sales Orders',
  'Delivery Scheduling',
  'Dispatch Planning',
  'Dispatch Tracking',
  'Transportation',
  'Expenses',
  'Retailer Visits',
  'Stock Transfers',
  'Stock Adjustments',
  'Scrap Inventory',
  'Shops',
  'Godowns',
];

Object.entries(initialRecords).forEach(([module, rows]) => {
  initialRecords[module] = rows.map((row) => ({
    ...row,
    businessId: row.businessId ?? DEMO_BUSINESS_ID,
    ...(locationModules.includes(module) && module !== 'Shops' && module !== 'Godowns'
      ? { location: row.location ?? DEMO_LOCATION }
      : {}),
  }));
});