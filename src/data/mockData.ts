
export const roles = [
  'Administrator',
  'Owner / Management',
  'Purchase Staff',
  'Inventory Staff',
  'Sales Staff',
  'Dispatch Manager',
  'Transport Staff',
  'Driver',
  'Reports Viewer',
] as const;

export const navGroups: Array<{
  title: string;
  items: Array<[string, string]>;
}> = [
  {
    title: 'GENERAL',
    items: [
      ['Dashboard', '/'],
      ['My Profile', '/profile'],
    ],
  },
  {
    title: 'MASTER MANAGEMENT',
    items: [
      ['Products', '/products'],
      ['Categories', '/categories'],
      ['Units of Measure', '/units'],
      ['Brands', '/brands'],
      ['Business Partners', '/partners'],
      ['Pricing Management', '/pricing'],
    ],
  },
  {
    title: 'OPERATIONS',
    items: [
      ['Procurement', '/procurement'],
      ['Inventory', '/inventory'],
      ['Sales Orders', '/sales'],
    ],
  },
  {
    title: 'LOGISTICS',
    items: [
      ['Delivery Scheduling', '/schedule'],
      ['Dispatch Planning', '/dispatch'],
      ['Dispatch Tracking', '/tracking'],
      ['Transportation', '/transport'],
    ],
  },
  {
    title: 'FINANCE & CONTROL',
    items: [
      ['Credit Management', '/credit'],
      ['Expenses', '/expenses'],
    ],
  },
  {
    title: 'REPORTS',
    items: [
      ['Inventory Reports', '/reports/inventory'],
      ['Sales Reports', '/reports/sales'],
      ['Retailer Outstanding', '/reports/credit'],
      ['Dispatch Reports', '/reports/dispatch'],
      ['Expense Reports', '/reports/expenses'],
      ['Transport Reports', '/reports/transport'],
      ['Management Analytics', '/reports/management'],
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      ['Shops', '/shops'],
      ['Godowns', '/godowns'],
      ['Stock Transfers', '/stock-transfers'],
      ['User Management', '/users'],
      ['Role & Permissions', '/permissions'],
      ['Settings', '/settings'],
      ['Mobile Operations', '/mobile'],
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
    action: 'Created Sales Order SO-2026-0088 (AED 18,450)',
    module: 'Sales Orders',
    actorName: 'Zaid Siddiqui',
    actorEmail: 'sales@alqaswaa.com',
    actorRole: 'Sales Staff',
    time: 'Today, 09:40 AM',
  },
  {
    id: 2,
    action: 'Updated delivery status for DLV-1042 (DXB 48291)',
    module: 'Dispatch Tracking',
    actorName: 'Rashid Khan',
    actorEmail: 'driver@alqaswaa.com',
    actorRole: 'Driver',
    time: 'Today, 08:55 AM',
  },
  {
    id: 3,
    action: 'Logged Company PO-2026-0142 for 1,200 bags OPC 53 Cement',
    module: 'Procurement',
    actorName: 'Bilal Ahmed',
    actorEmail: 'purchase@alqaswaa.com',
    actorRole: 'Purchase Staff',
    time: 'Yesterday, 04:15 PM',
  },
  {
    id: 4,
    action: 'Flagged Low Stock alert on Wall Putty 20kg (180 bags)',
    module: 'Inventory',
    actorName: 'Sajid Mahmood',
    actorEmail: 'inventory@alqaswaa.com',
    actorRole: 'Inventory Staff',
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
      brand: 'Al Safwa',
      unit: 'Bag',
      status: 'Active',
    },
    {
      id: 2,
      name: 'TMT Steel 12mm',
      code: 'STL-TMT12',
      category: 'Steel',
      brand: 'Gulf Steel',
      unit: 'MT',
      status: 'Active',
    },
    {
      id: 3,
      name: 'Wall Putty 20kg',
      code: 'PUT-20',
      category: 'Putty',
      brand: 'BuildPro',
      unit: 'Bag',
      status: 'Active',
    },
  ],

  Categories: [
    { id: 1, name: 'Cement', description: 'Cement products', status: 'Active' },
    { id: 2, name: 'Steel', description: 'Steel products', status: 'Active' },
    { id: 3, name: 'Putty', description: 'Putty products', status: 'Active' },
  ],

  'Units of Measure': [
    { id: 1, name: 'Bag', symbol: 'bag' },
    { id: 2, name: 'Metric Ton', symbol: 'MT' },
    { id: 3, name: 'Piece', symbol: 'pcs' },
  ],

  Brands: [
    { id: 1, name: 'Al Safwa', type: 'Cement', status: 'Active' },
    { id: 2, name: 'Gulf Steel', type: 'Steel', status: 'Active' },
    { id: 3, name: 'BuildPro', type: 'Putty', status: 'Active' },
  ],

  'Business Partners': [
    {
      id: 1,
      name: 'Al Noor Building Materials',
      type: 'Retailer',
      phone: '+971 50 123 4567',
      creditLimit: 50000,
      outstanding: 18200,
      ownerEmail: 'sales@alqaswaa.com',
      salesRep: 'Zaid Siddiqui',
      status: 'Active',
    },
    {
      id: 2,
      name: 'Modern Construction LLC',
      type: 'Contractor',
      phone: '+971 55 555 0101',
      creditLimit: 25000,
      outstanding: 6400,
      ownerEmail: 'admin@alqaswaa.com',
      salesRep: 'Tariq Al-Mansoor',
      status: 'Active',
    },
    {
      id: 3,
      name: 'FastTrack Logistics',
      type: 'Transporter',
      phone: '+971 52 456 7890',
      creditLimit: 0,
      outstanding: 0,
      ownerEmail: 'transport@alqaswaa.com',
      salesRep: 'Nadeem Qureshi',
      status: 'Active',
    },
  ],

  'Pricing Management': [
    {
      id: 1,
      product: 'OPC 53 Grade Cement',
      brand: 'Al Safwa',
      minPrice: 14.5,
      rate: 16.25,
      unit: 'Bag',
    },
    {
      id: 2,
      product: 'TMT Steel 12mm',
      brand: 'Gulf Steel',
      minPrice: 2200,
      rate: 2380,
      unit: 'MT',
    },
  ],

  Procurement: [
    {
      id: 1,
      reference: 'PO-2026-0142',
      type: 'Company Procurement',
      supplier: 'Al Safwa Cement Co.',
      date: '2026-12-10',
      product: 'OPC 53 Grade Cement',
      quantity: 1200,
      unit: 'Bag',
      amount: 17400,
      ownerEmail: 'purchase@alqaswaa.com',
      createdBy: 'Bilal Ahmed',
      status: 'Received',
    },
    {
      id: 2,
      reference: 'PO-2026-0141',
      type: 'Depot Procurement (Self)',
      supplier: 'Main Depot',
      date: '2026-12-08',
      product: 'TMT Steel 12mm',
      quantity: 18,
      unit: 'MT',
      amount: 39600,
      ownerEmail: 'admin@alqaswaa.com',
      createdBy: 'Tariq Al-Mansoor',
      status: 'Received',
    },
  ],

  Inventory: [
    {
      id: 1,
      product: 'OPC 53 Grade Cement',
      brand: 'Al Safwa',
      category: 'Cement',
      unit: 'Bag',
      quantity: 4820,
      status: 'In Stock',
    },
    {
      id: 2,
      product: 'TMT Steel 12mm',
      brand: 'Gulf Steel',
      category: 'Steel',
      unit: 'MT',
      quantity: 36.5,
      status: 'In Stock',
    },
    {
      id: 3,
      product: 'Wall Putty 20kg',
      brand: 'BuildPro',
      category: 'Putty',
      unit: 'Bag',
      quantity: 180,
      status: 'Low Stock',
    },
  ],

  'Sales Orders': [
    {
      id: 1,
      order: 'SO-2026-0088',
      retailer: 'Al Noor Building Materials',
      date: '2026-12-12',
      items: 3,
      total: 18450,
      ownerEmail: 'sales@alqaswaa.com',
      salesRep: 'Zaid Siddiqui',
      status: 'Confirmed',
    },
    {
      id: 2,
      order: 'SO-2026-0087',
      retailer: 'Modern Construction LLC',
      date: '2026-12-11',
      items: 2,
      total: 42800,
      ownerEmail: 'admin@alqaswaa.com',
      salesRep: 'Tariq Al-Mansoor',
      status: 'Pending',
    },
  ],

  'Delivery Scheduling': [
    {
      id: 1,
      delivery: 'DLV-1042',
      retailer: 'Al Noor Building Materials',
      date: '2026-12-13',
      window: '09:00–12:00',
      driver: 'Rashid Khan',
      assignedTo: 'Rashid Khan',
      status: 'Scheduled',
    },
    {
      id: 2,
      delivery: 'DLV-1041',
      retailer: 'Modern Construction LLC',
      date: '2026-12-13',
      window: '13:00–16:00',
      driver: 'Omar Ali',
      assignedTo: 'Omar Ali',
      status: 'Scheduled',
    },
  ],

  'Dispatch Planning': [
    {
      id: 1,
      order: 'SO-2026-0088',
      retailer: 'Al Noor Building Materials',
      required: '500 bags',
      available: '4,820 bags',
      credit: 'AED 31,800',
      date: '2026-12-13',
      driver: 'Rashid Khan',
      status: 'Ready',
    },
    {
      id: 2,
      order: 'SO-2026-0087',
      retailer: 'Modern Construction LLC',
      required: '12 MT',
      available: '36.5 MT',
      credit: 'AED 18,600',
      date: '2026-12-13',
      driver: 'Omar Ali',
      status: 'Review',
    },
  ],

  'Dispatch Tracking': [
    {
      id: 1,
      reference: 'DSP-0521',
      order: 'SO-2026-0088',
      retailer: 'Al Noor Building Materials',
      ordered: 500,
      dispatched: 500,
      delivered: 480,
      short: 20,
      driver: 'Rashid Khan',
      assignedTo: 'Rashid Khan',
      status: 'In Transit',
    },
    {
      id: 2,
      reference: 'DSP-0520',
      order: 'SO-2026-0087',
      retailer: 'Modern Construction LLC',
      ordered: 12,
      dispatched: 12,
      delivered: 12,
      short: 0,
      driver: 'Omar Ali',
      assignedTo: 'Omar Ali',
      status: 'Delivered',
    },
  ],

  Transportation: [
    {
      id: 1,
      vehicle: 'DXB 48291',
      transporter: 'FastTrack Logistics',
      delivery: 'DLV-1042',
      driver: 'Rashid Khan',
      freight: 450,
      status: 'In Transit',
    },
    {
      id: 2,
      vehicle: 'SHJ 19384',
      transporter: 'Own Fleet',
      delivery: 'DLV-1041',
      driver: 'Omar Ali',
      freight: 320,
      status: 'Completed',
    },
  ],

  'Credit Management': [
    {
      id: 1,
      retailer: 'Al Noor Building Materials',
      creditLimit: 50000,
      outstanding: 18200,
      available: 31800,
      ownerEmail: 'sales@alqaswaa.com',
      salesRep: 'Zaid Siddiqui',
    },
    {
      id: 2,
      retailer: 'Modern Construction LLC',
      creditLimit: 25000,
      outstanding: 6400,
      available: 18600,
      ownerEmail: 'admin@alqaswaa.com',
      salesRep: 'Tariq Al-Mansoor',
    },
  ],

  Expenses: [
    {
      id: 1,
      category: 'Fuel',
      date: '2026-12-12',
      amount: 680,
      description: 'Delivery fleet refuelling',
    },
    {
      id: 2,
      category: 'Electricity',
      date: '2026-12-10',
      amount: 1250,
      description: 'Warehouse utility bill',
    },
    {
      id: 3,
      category: 'Rent',
      date: '2026-12-01',
      amount: 6500,
      description: 'Main depot monthly rent',
    },
  ],

  'User Management': [
    {
      id: 1,
      name: 'Tariq Al-Mansoor',
      email: 'admin@alqaswaa.com',
      role: 'Administrator',
      status: 'Active',
    },
    {
      id: 2,
      name: 'Zaid Siddiqui',
      email: 'sales@alqaswaa.com',
      role: 'Sales Staff',
      status: 'Active',
    },
    {
      id: 3,
      name: 'Hamza Darwish',
      email: 'dispatch@alqaswaa.com',
      role: 'Dispatch Manager',
      status: 'Active',
    },
    {
      id: 4,
      name: 'Nadeem Qureshi',
      email: 'transport@alqaswaa.com',
      role: 'Transport Staff',
      status: 'Active',
    },
    {
      id: 5,
      name: 'Rashid Khan',
      email: 'driver@alqaswaa.com',
      role: 'Driver',
      status: 'Active',
    },
  ],

  'Role & Permissions': roles.map((role, index) => ({
    id: index + 1,
    role,
    access: index === 0 ? 'Full System Access (*)' : 'Policy-Scoped Modules',
    status: 'Configured',
  })),
};

// Demo location defaults.
// The businessId must match the actual demo business ID in App.tsx.
const DEMO_BUSINESS_ID = 1;
const DEMO_LOCATION = 'Main Depot';

const locationModules = [
  'Procurement',
  'Inventory',
  'Delivery Scheduling',
  'Dispatch Planning',
  'Dispatch Tracking',
  'Transportation',
  'Stock Transfers',
];

Object.entries(initialRecords).forEach(([module, rows]) => {
  initialRecords[module] = rows.map((row) => ({
    ...row,
    businessId: row.businessId ?? DEMO_BUSINESS_ID,
    ...(locationModules.includes(module)
      ? { location: row.location ?? DEMO_LOCATION }
      : {}),
  }));
});
