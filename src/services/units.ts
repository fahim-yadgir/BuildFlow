// Cement and putty are bought and sold in both bags and metric tons. Stock stays in the item's own unit
type Item = { unit?: unknown; bagWeightKg?: unknown };

const isBag = (u: unknown) => /^bags?$/i.test(String(u ?? '').trim());
const isTon = (u: unknown) => /^(mt|ton|tons|metric ton)$/i.test(String(u ?? '').trim());
export const round3 = (n: number) => Math.round(n * 1000) / 1000;

// The units a bill can be entered in. Only items with a bag weight can switch between Bag and MT
export function unitChoices(item?: Item): string[] {
  const unit = String(item?.unit ?? '');
  if (!(Number(item?.bagWeightKg) > 0) || !(isBag(unit) || isTon(unit))) return unit ? [unit] : [];
  return [unit, isBag(unit) ? 'MT' : 'Bag'];
}

// How many of the item's own units make one of the chosen unit
export function unitFactor(item: Item | undefined, chosen: string): number {
  const weight = Number(item?.bagWeightKg);
  if (!item || !(weight > 0) || !chosen || chosen === item.unit) return 1;
  return isTon(chosen) ? 1000 / weight : weight / 1000;
}
