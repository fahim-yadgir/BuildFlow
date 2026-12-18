import type { Row } from './schema';

// Per-render lookups (locations, stock, dropdown options) filled in by App for the signed-in business.
// Kept in one shared object because an ES module cannot reassign another module's `let` export.
export const ctx = {
  locationOptions: [] as string[],
  customerOptions: [] as string[],
  supplierOptions: [] as string[],
  businessStock: [] as Row[],
  productCategoryOptions: [] as string[],
  productBrandOptions: [] as string[],
  productUnitOptions: [] as string[],
};
