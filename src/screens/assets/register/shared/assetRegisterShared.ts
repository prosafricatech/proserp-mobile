// Helpers the Asset Register screens share: web's net book value formula (AssetRegisterListItem
// and AssetDisposalDialogContent compute it the same way), its status chip colours and the
// queries every register mutation refreshes.

import type { QueryClient } from '@tanstack/react-query';
import type { AssetDetail, AssetStatus } from '../../../../api/modules/assets/types';
import type { Palette } from '../../../../theme/palette';
import { assetKeys } from '../../assetQueries';

/**
 * Web: acquisition_cost − (latest_depreciation_entry.accumulated_depreciation_after ??
 * accumulated_depreciation_bf ?? 0). Amounts may arrive as strings; web relies on JavaScript's
 * implicit conversion in the subtraction, Number() does the same here.
 */
export function netBookValue(asset: AssetDetail) {
  const accumulated =
    asset.latest_depreciation_entry?.accumulated_depreciation_after ??
    asset.accumulated_depreciation_bf ??
    0;
  return Number(asset.acquisition_cost ?? 0) - Number(accumulated);
}

/** Web STATUS_COLORS: draft default, active success, under_maintenance warning, disposed error. */
export function assetStatusColor(status: AssetStatus, palette: Palette) {
  switch (status) {
    case 'active':
      return palette.success;
    case 'under_maintenance':
      return palette.warning;
    case 'disposed':
      return palette.error;
    default:
      return palette.textSecondary;
  }
}

/**
 * Web invalidates ['assets'] after a create, update, activation, import, delete, disposal and
 * undo: the register list. Mobile also refreshes the bookable assets (the drawer keeps the
 * bookings calendar mounted, and these change which assets are bookable), as assetQueries maps.
 */
export function invalidateAssetRegister(
  queryClient: QueryClient,
  organizationId: number | string | undefined
) {
  void queryClient.invalidateQueries({ queryKey: assetKeys.register.list(organizationId) });
  void queryClient.invalidateQueries({ queryKey: assetKeys.bookings.assetOptions(organizationId) });
}
