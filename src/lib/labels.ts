// Names shown on screen. The internal keys stay unchanged so saved data and permissions keep working
const NAMES: Record<string, string> = {
  Products: 'Inventory',
  Procurement: 'Purchase Bills',
  'Business Partners': 'Parties',
  'Sales Orders': 'Invoice / Bill',
};
export const displayName = (key: string) => NAMES[key] ?? key;
