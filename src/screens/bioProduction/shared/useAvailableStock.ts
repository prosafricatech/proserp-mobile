// Port of live-repo bioProduction/rounds/useAvailableStock.ts: what the store holds of a
// product for a cost center, as the sales form reads it (the same product balances endpoint).
// `available` is the balance as at the date; `usable` is what may actually be issued on that
// date: the lower of that and today's balance, because a backdated issue must not leave a later
// balance negative. Both are in the chosen unit of measure, and null until known.

import { useQuery } from '@tanstack/react-query';
import { productsApi } from '../../../api/modules/procurement/products/services';
import { useAuth } from '../../../auth/AuthProvider';
import { bioKeys } from '../bioQueries';

type StockQuery = {
  productId?: number | null;
  storeId?: number | null;
  costCenterId?: number | null;
  unitId?: number | string | null;
  /** 'YYYY-MM-DD HH:mm:ss': stock is read as at that moment, which is how the server issues it. */
  date?: string;
};

type Balances = Awaited<ReturnType<typeof productsApi.storeBalances>>;

/** The balances request of one product row (also used for many rows at once with useQueries). */
export const stockQueryOptions = (
  organizationId: number | string | undefined,
  { productId, storeId, costCenterId, unitId, date }: StockQuery
) => ({
  queryKey: bioKeys.stock(organizationId, { productId, storeId, costCenterId, unitId, date }),
  queryFn: () =>
    productsApi.storeBalances({
      as_at: date,
      productId: Number(productId),
      storeIds: [storeId],
      costCenterId,
      measurement_unit_id: unitId || undefined,
    }),
  enabled: !!productId && !!storeId && !!costCenterId && !!date,
});

/** `available` and `usable` (see the header) from the balances answer, null until known. */
export const stockFigures = (
  data: Balances | undefined,
  {
    storeId,
    costCenterId,
    enabled,
  }: Pick<StockQuery, 'storeId' | 'costCenterId'> & {
    enabled: boolean;
  }
) => {
  const row = data?.stock_balances?.find(
    (balance) =>
      String(balance.store_id) === String(storeId) &&
      String(balance.cost_center_id) === String(costCenterId)
  );
  const available = enabled && data ? (row ? Number(row.balance) : 0) : null;
  const current = row?.current_balance != null ? Number(row.current_balance) : available;
  const usable = available == null ? null : Math.max(0, Math.min(available, current ?? available));

  return { available, usable };
};

export const useAvailableStock = (stock: StockQuery) => {
  const { authOrganization } = useAuth();
  const options = stockQueryOptions(authOrganization?.organization.id, stock);
  const { data, isFetching } = useQuery(options);
  const { available, usable } = stockFigures(data, { ...stock, enabled: options.enabled });

  return { available, usable, isFetching, enabled: options.enabled };
};
