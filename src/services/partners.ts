type Row = Record<string, any>;

// 15 character GSTIN, e.g. 27ABCDE1234F1Z5
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
// 10 character PAN, e.g. ABCDE1234F
export const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;

// The first two digits of a GSTIN are the state code
const GST_STATES: Record<string, string> = {
  '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand',
  '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim',
  '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya',
  '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
  '24': 'Gujarat', '25': 'Dadra and Nagar Haveli and Daman and Diu', '26': 'Dadra and Nagar Haveli and Daman and Diu',
  '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu',
  '34': 'Puducherry', '35': 'Andaman and Nicobar Islands', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh',
};

export const INDIAN_STATES = [...new Set(Object.values(GST_STATES))].sort();

export const stateFromGst = (gst?: string) => GST_STATES[String(gst ?? '').slice(0, 2)] ?? '';

export const formatAddress = (c: Row) =>
  [c.address, c.city, [c.state, c.pincode].filter(Boolean).join(' ')].filter((v) => String(v ?? '').trim()).join(', ');