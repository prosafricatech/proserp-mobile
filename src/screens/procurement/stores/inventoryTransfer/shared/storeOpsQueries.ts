import type { QueryClient } from '@tanstack/react-query';
import type { ProductStoreBalancesParams } from '../../../../../api/modules/procurement/products/types';
import { storeStockKey, storesKey } from '../../shared/storeKeys';

// Query keys of the Inventory Transfers and Stock Adjustments store tabs.
type OrgId = number | string | undefined;

export const inventoryTransferKeys = {
  all: (orgId: OrgId) => ['procurement', orgId, 'inventoryTransfers'],
  list: (orgId: OrgId, storeId: number) => [
    'procurement',
    orgId,
    'inventoryTransfers',
    'list',
    storeId,
  ],
  detail: (orgId: OrgId, id: number) => ['procurement', orgId, 'inventoryTransfers', 'detail', id],
  trns: (orgId: OrgId, transferId: number) => [
    'procurement',
    orgId,
    'inventoryTransfers',
    'trns',
    transferId,
  ],
  trn: (orgId: OrgId, trnId: number) => ['procurement', orgId, 'inventoryTransfers', 'trn', trnId],
  deliverySuggestions: (orgId: OrgId) => [
    'procurement',
    orgId,
    'inventoryTransfers',
    'deliverySuggestions',
  ],
};

export const stockAdjustmentKeys = {
  all: (orgId: OrgId) => ['procurement', orgId, 'stockAdjustments'],
  list: (orgId: OrgId, storeId: number) => [
    'procurement',
    orgId,
    'stockAdjustments',
    'list',
    storeId,
  ],
  detail: (orgId: OrgId, id: number) => ['procurement', orgId, 'stockAdjustments', 'detail', id],
  existedProducts: (orgId: OrgId, storeId: number) => [
    'procurement',
    orgId,
    'stockAdjustments',
    'existedProducts',
    storeId,
  ],
};

// GET /products/{id}/balances for one store, cost center, unit and date (null: not requested).
export const productBalancesKey = (orgId: OrgId, params: ProductStoreBalancesParams | null) => [
  'procurement',
  orgId,
  'productBalances',
  params,
];

// Every cost center (web CostCenterSelector with removedCostCentersIds), shared raw-data key.
export const allCostCentersKey = (orgId: OrgId) => ['masters', orgId, 'costCenters', 'all'];

// Stock moved: refresh the stores' stock queries (store stock tab, store list, product
// balances) so tabs that stay mounted show the new figures. The store record itself
// (StoreProfileProvider's 'show' query) does not change, so the open profile is not reloaded.
export function invalidateStoreStock(queryClient: QueryClient, orgId: OrgId) {
  void queryClient.invalidateQueries({ queryKey: storeStockKey(orgId) });
  void queryClient.invalidateQueries({ queryKey: ['procurement', orgId, 'productBalances'] });
  return queryClient.invalidateQueries({
    queryKey: storesKey(orgId),
    predicate: (query) => query.queryKey[3] !== 'show',
  });
}
