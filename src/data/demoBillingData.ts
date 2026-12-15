
type DemoCustomer = {
  id: number;
  businessId: number | string;
  name: string;
  type: string;
  phone: string;
  email: string;
  gstNumber: string;
  pan: string;
  contactPerson: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  creditLimit: number;
  outstanding: number;
  status: string;
};

export const getDemoBillingCustomers = (
  businessId: number | string
): DemoCustomer[] => [
  {
    id: -1001,
    businessId,
    name: 'DEMO - Shree Ganesh Traders',
    type: 'Retailer',
    phone: '9876543210',
    email: 'ganesh.demo@example.com',
    gstNumber: '27ABCDE1234F1Z5',
    pan: 'ABCDE1234F',
    contactPerson: 'Rahul Sharma',
    address: 'Shop No. 12, Market Yard',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411037',
    creditLimit: 150000,
    outstanding: 25000,
    status: 'Active',
  },
  {
    id: -1002,
    businessId,
    name: 'DEMO - Maharashtra Build Mart',
    type: 'Retailer',
    phone: '9823456789',
    email: 'buildmart.demo@example.com',
    gstNumber: '27BCDEF2345G1Z6',
    pan: 'BCDEF2345G',
    contactPerson: 'Amit Patil',
    address: 'Plot No. 45, MIDC Road',
    city: 'Pimpri-Chinchwad',
    state: 'Maharashtra',
    pincode: '411018',
    creditLimit: 250000,
    outstanding: 48000,
    status: 'Active',
  },
  {
    id: -1003,
    businessId,
    name: 'DEMO - Royal Construction',
    type: 'Contractor',
    phone: '9765432108',
    email: 'royal.demo@example.com',
    gstNumber: '27CDEFG3456H1Z7',
    pan: 'CDEFG3456H',
    contactPerson: 'Sahil Khan',
    address: 'Baner Main Road',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411045',
    creditLimit: 500000,
    outstanding: 72500,
    status: 'Active',
  },
  {
    id: -1004,
    businessId,
    name: 'DEMO - Om Sai Enterprises',
    type: 'Retailer',
    phone: '9890123456',
    email: 'omsai.demo@example.com',
    gstNumber: '27DEFGH4567J1Z8',
    pan: 'DEFGH4567J',
    contactPerson: 'Vikram Jadhav',
    address: 'Near Railway Station',
    city: 'Nashik',
    state: 'Maharashtra',
    pincode: '422001',
    creditLimit: 100000,
    outstanding: 12000,
    status: 'Active',
  },
  {
    id: -1005,
    businessId,
    name: 'DEMO - Gujarat Steel Suppliers',
    type: 'Retailer',
    phone: '9876501234',
    email: 'gujaratsteel.demo@example.com',
    gstNumber: '24EFGHI5678K1Z9',
    pan: 'EFGHI5678K',
    contactPerson: 'Karan Mehta',
    address: 'Ring Road Industrial Area',
    city: 'Ahmedabad',
    state: 'Gujarat',
    pincode: '380001',
    creditLimit: 300000,
    outstanding: 35000,
    status: 'Active',
  },
  {
    id: -1006,
    businessId,
    name: 'DEMO - Delhi Hardware House',
    type: 'Retailer',
    phone: '9810012345',
    email: 'delhi.demo@example.com',
    gstNumber: '07FGHIJ6789L1Z2',
    pan: 'FGHIJ6789L',
    contactPerson: 'Arjun Verma',
    address: 'Shop 18, Industrial Market',
    city: 'New Delhi',
    state: 'Delhi',
    pincode: '110006',
    creditLimit: 200000,
    outstanding: 18000,
    status: 'Active',
  },
  {
    id: -1007,
    businessId,
    name: 'DEMO - Karnataka Cement Depot',
    type: 'Retailer',
    phone: '9845012345',
    email: 'karnataka.demo@example.com',
    gstNumber: '29GHIJK7890M1Z3',
    pan: 'GHIJK7890M',
    contactPerson: 'Manoj Rao',
    address: 'Peenya Industrial Area',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560058',
    creditLimit: 400000,
    outstanding: 60000,
    status: 'Active',
  },
];
