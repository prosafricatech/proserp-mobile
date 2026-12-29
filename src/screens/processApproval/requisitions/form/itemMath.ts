import type {
  ProductOption,
  UnitOption,
} from '../../../../api/modules/processApproval/requisitions/services';

// The requisition item forms import toNumber from here; it lives in src/lib/numbers.
export { toNumber } from '../../../../lib/numbers';

export const formatAmount = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Units a product can be requested in: its primary unit plus secondary units, or the
// legacy single measurement_unit (RequisitionProductItemForm's combinedUnits).
export function productUnits(product?: ProductOption | null): UnitOption[] {
  if (!product) return [];
  if (product.primary_unit) {
    return [...(product.secondary_units ?? []), product.primary_unit];
  }
  return product.measurement_unit
    ? [
        {
          id: product.measurement_unit.id,
          unit_symbol: product.measurement_unit.symbol,
          allows_fractional: product.measurement_unit.allows_fractional,
        },
      ]
    : [];
}

// live-repo measurement-unit-helpers.js unitAllowsFractional().
export function unitAllowsFractional(product?: ProductOption | null, unitId?: number | null) {
  if (!product) return true;
  const unit = unitId
    ? productUnits(product).find((candidate) => candidate.id === unitId)
    : product.primary_unit;
  return unit?.allows_fractional !== false;
}
