import { useQueries } from '@tanstack/react-query';
import type { UserOutlet } from '../../../../../api/modules/pos/counter/types';
import { productsApi } from '../../../../../api/modules/procurement/products/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { deliveryKeys } from './deliveryQueries';

// One row of GET /products/{id}/balances `stock_balances`.
type StockBalance = {
  store_id: number;
  cost_center_id: number;
  balance?: number | string | null;
  current_balance?: number | string | null;
};

export type BalanceRow = {
  productId?: number;
  storeId: number | null | undefined;
  measurementUnitId?: number;
  // Edit form only: the row quantity web read when it asked for this balance.
  fetchQuantity?: number;
};

// Web keeps these in the form values (items.n.available_balance / current_balance).
export type RowBalance = {
  available_balance: number | string;
  current_balance: number | string;
  isRetrieving: boolean;
};

const NO_BALANCE: RowBalance = { available_balance: 0, current_balance: 0, isRetrieving: false };

type Props = {
  editing: boolean;
  rows: BalanceRow[];
  asAt: string;
  outlet: UserOutlet | null;
};

// The retrieveBalances() of live-repo SalesDispatchItemForm (new dispatch) and
// SalesEditDispatchItemForm (edit): productServices.getStoreBalances for every row's store,
// as at the dispatch date, at the outlet's cost center. Web fetches imperatively and writes
// the figures into the form; mobile derives them from one query per row.
export function useDispatchBalances({ editing, rows, asAt, outlet }: Props): RowBalance[] {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const costCenterId = outlet?.cost_center?.id;

  const paramsOf = (row: BalanceRow) =>
    editing
      ? // The edit form sends no measurement unit and no store when the row has none.
        {
          as_at: asAt,
          productId: row.productId ?? 0,
          storeIds: row.storeId ? [row.storeId] : [],
          costCenterId,
          sales_outlet_id: outlet?.id,
        }
      : {
          as_at: asAt,
          productId: row.productId ?? 0,
          storeIds: [row.storeId],
          costCenterId,
          sales_outlet_id: outlet?.id,
          measurement_unit_id: row.measurementUnitId,
        };

  const results = useQueries({
    queries: rows.map((row) => {
      const params = paramsOf(row);
      return {
        queryKey: deliveryKeys.productBalances(organizationId, params),
        queryFn: () =>
          productsApi.storeBalances(params) as Promise<{ stock_balances?: StockBalance[] }>,
        enabled: editing ? !!row.productId : !!row.productId && row.storeId != null,
        staleTime: 0,
      };
    }),
  });

  return rows.map((row, index) => {
    const result = results[index];
    const findBalance = (list: StockBalance[]) =>
      list.find(
        (balance) => balance.store_id === row.storeId && balance.cost_center_id === costCenterId
      );

    if (editing) {
      if (!row.productId) return { ...NO_BALANCE, available_balance: 'N/A' };
      if (!result?.data && !result?.isError) {
        return { ...NO_BALANCE, isRetrieving: !!result?.isFetching };
      }
      const list = result.data?.stock_balances;
      // Web lands in its catch (available 'N/A') when the request fails or has no balances.
      if (result.isError || (row.storeId && !Array.isArray(list))) {
        return { ...NO_BALANCE, available_balance: 'N/A', isRetrieving: result.isFetching };
      }
      const storeBalance = row.storeId && list ? findBalance(list) : undefined;
      return {
        available_balance: parseFloat(String(storeBalance?.balance || '0')),
        // WEB-QUIRK: the current balance adds the row quantity as it was when the balance was
        // requested (on open, or when a store was picked), not the quantity being saved.
        current_balance:
          parseFloat(String(storeBalance?.current_balance || '0')) + (row.fetchQuantity ?? 0),
        isRetrieving: result.isFetching,
      };
    }

    // No store yet: web sets the available balance to 0 without asking.
    if (!row.productId || row.storeId == null || !result) return NO_BALANCE;
    if (!result.data && !result.isError) {
      return { ...NO_BALANCE, isRetrieving: result.isFetching };
    }
    const list = result.data?.stock_balances;
    if (result.isError || !Array.isArray(list)) {
      return { ...NO_BALANCE, isRetrieving: result.isFetching };
    }
    const storeBalance = findBalance(list);
    // Web keeps the figures as the backend sends them (no number conversion).
    return {
      available_balance: storeBalance?.balance ?? 0,
      current_balance: storeBalance?.current_balance ?? 0,
      isRetrieving: result.isFetching,
    };
  });
}
