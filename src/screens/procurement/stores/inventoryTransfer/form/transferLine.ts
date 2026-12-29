import type { InventoryTransferItem } from '../../../../../api/modules/procurement/inventoryTransfers/services';
import type { ProductOption } from '../../../../../api/modules/processApproval/requisitions/services';
import { productUnits } from '../../../../processApproval/requisitions/form/itemMath';

// One line of the transfer form: a saved item from GET /inventory-transfers/{id} (with `id`
// and its sending movement) or a line added in the form (web InventoryTrasferItemForm data).
export type TransferLine = Omit<InventoryTransferItem, 'id'> & { id?: number };

// Web calculateUpdatedBalance(): the quantity of the same product already on the list (lines
// not saved yet, other than this one), converted into the unit picked for this line.
export function existingLineQuantity({
  items,
  index,
  product,
  pickedUnitId,
}: {
  items: TransferLine[];
  index: number;
  product?: ProductOption;
  pickedUnitId: number | null;
}) {
  if (!product) return 0;
  const units = productUnits(product);
  const pickedUnit = units.find((unit) => unit.id === pickedUnitId);
  const pickedUnitFactor = pickedUnit?.conversion_factor || 1;
  const primaryUnitId = product.primary_unit?.id;

  return items
    .filter((line, lineIndex) => line.product?.id === product.id && lineIndex !== index && !line.id)
    .reduce((total, line) => {
      const lineUnitFactor =
        units.find((unit) => unit.id === line.measurement_unit_id)?.conversion_factor || 1;
      const factor =
        pickedUnit?.id === primaryUnitId
          ? line.measurement_unit_id !== primaryUnitId
            ? 1 / lineUnitFactor // secondary → primary
            : 1
          : line.measurement_unit_id === primaryUnitId
            ? pickedUnitFactor // primary → secondary
            : pickedUnitFactor / lineUnitFactor; // secondary → another secondary
      return total + Number(line.quantity) * factor;
    }, 0);
}
