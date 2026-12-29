// Port of the reference-data queries live-repo fuelStation screens repeat inline: the user's
// stations (the shifts and dippings pickers, the reports, ['userStations', { userId }]), and what
// the shift form reads while it is filled: the previous shift's closing readings
// (retrieveLastReadings), the selling prices at the shift start (getProductsSellingPrices) and
// the chart of accounts (LedgerSelectProvider, for the ledger pickers, the shift summary and the
// shift document).
//
// All four are saved on the device (persistedQuery): a new shift can be drafted offline only with
// the station, its predecessor and the prices fetched while online (decision D3). Nothing else in
// Fuel is persisted. Offline with nothing saved, a query waits for the network: check
// isUnavailableOffline() and show dictionary.offline.notAvailableOffline.

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import {
  extractLedgers,
  ledgersApi,
  type LedgerOption,
} from '../../../api/modules/accounts/ledgers/services';
import { salesShiftsApi } from '../../../api/modules/fuelStations/salesShifts/services';
import { stationsApi } from '../../../api/modules/fuelStations/stations/services';
import { useAuth } from '../../../auth/AuthProvider';
import type { LedgerFilters } from '../../../components/form/LedgerSelect';
import { persistedQuery } from '../../../lib/offline/queryPersistence';
import { fuelKeys } from '../fuelQueries';

// One helper for every wave-2 module: offline with no saved copy, nothing to show.
export { isUnavailableOffline } from '../../bioProduction/shared/bioReferenceQueries';

const NO_LEDGERS: LedgerOption[] = [];

function useOrganizationId() {
  const { authOrganization } = useAuth();
  return authOrganization?.organization.id;
}

/**
 * Web ['userStations', { userId }]: the stations the signed-in user works at, in full (shift
 * teams, cashiers with their ledgers, pumps, tanks, products, collection ledgers, users).
 */
export function useUserStations() {
  const organizationId = useOrganizationId();
  const { authUser } = useAuth();
  const userId = authUser?.user?.id;

  return useQuery({
    queryKey: fuelKeys.userStations(organizationId, userId),
    queryFn: () => stationsApi.userStations(userId!),
    enabled: organizationId != null && userId != null,
    ...persistedQuery,
  });
}

/**
 * Web retrieveLastReadings({ stationId, shift_start }): the shift before `shiftStart` at the
 * station, or null. Its cashiers' closing pump readings open the new shift's pumps and its
 * closing dipping opens the new dipping. Web treats a failed call as "no predecessor".
 * Pass `shiftStart` exactly as the form sends it (web: the ISO string).
 */
export function useShiftPredecessor(
  stationId: number | null | undefined,
  shiftStart: string | null | undefined,
  { enabled = true }: { enabled?: boolean } = {}
) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: fuelKeys.salesShifts.predecessor(
      organizationId,
      stationId ?? null,
      shiftStart ?? null
    ),
    queryFn: () => stationsApi.shiftPredecessor(stationId!, shiftStart!),
    enabled: enabled && organizationId != null && stationId != null && !!shiftStart,
    ...persistedQuery,
  });
}

/**
 * Web getProductsSellingPrices({ product_ids, sales_outlet_id, as_at }): each product's price at
 * the station at `asAt` (web: the shift start), as `{ product_id, price }`. Web passes the
 * unique product ids of the station's pumps; the order does not matter, so the key sorts them.
 */
export function useProductsSellingPrices(
  productIds: number[] | null | undefined,
  stationId: number | null | undefined,
  asAt: string | null | undefined,
  { enabled = true }: { enabled?: boolean } = {}
) {
  const organizationId = useOrganizationId();
  const ids = useMemo(
    () => Array.from(new Set(productIds ?? [])).sort((a, b) => a - b),
    [productIds]
  );

  return useQuery({
    queryKey: fuelKeys.salesShifts.sellingPrices(
      organizationId,
      stationId ?? null,
      ids,
      asAt ?? null
    ),
    queryFn: () =>
      salesShiftsApi.productsSellingPrices({
        product_ids: ids,
        sales_outlet_id: stationId!,
        as_at: asAt!,
      }),
    enabled: enabled && organizationId != null && stationId != null && !!asAt && ids.length > 0,
    ...persistedQuery,
  });
}

/**
 * Web LedgerSelectProvider (['ledgerOptions', 'stakeholders'], 5 minutes fresh): the chart of
 * accounts, flattened to the ledgers a picker with these filters offers (the same rules as
 * useLedgerSelectOptions). No filters = every ledger, web's `ungroupedLedgerOptions` (the shift
 * summary and the shift document find cash ledgers in it by `ledger_group_id === 13`).
 * The shift form builds its ledger pickers from this list (SelectInput + ledgerSelectOption, or
 * FuelLedgerSelect), not from LedgerSelect, whose accounts list is not saved on the device.
 */
export function useFuelLedgerOptions(filters: LedgerFilters = {}, enabled = true) {
  const organizationId = useOrganizationId();
  const query = useQuery({
    queryKey: fuelKeys.ledgerOptions(organizationId),
    queryFn: () => ledgersApi.options(),
    enabled: enabled && organizationId != null,
    // Web caches the tree for 5 minutes.
    staleTime: 5 * 60 * 1000,
    ...persistedQuery,
  });

  // Callers usually pass inline arrays; a string key keeps the memo stable between renders.
  const toId = (entry: number | { id: number }) => (typeof entry === 'number' ? entry : entry.id);
  const filterKey = JSON.stringify([
    filters.allowedGroups ?? [],
    filters.notAllowedGroups ?? [],
    (filters.allowedLedgers ?? []).map(toId),
    (filters.notAllowedLedgers ?? []).map(toId),
  ]);

  const ledgers = useMemo(() => {
    if (!query.data) return NO_LEDGERS;
    const [allowedGroups, notAllowedGroups, allowedLedgerIds, notAllowedLedgerIds] = JSON.parse(
      filterKey
    ) as [string[], string[], number[], number[]];
    return extractLedgers(query.data, {
      allowedGroups,
      notAllowedGroups,
      allowedLedgerIds,
      notAllowedLedgerIds,
    });
  }, [query.data, filterKey]);

  return {
    ledgers,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    /** The query itself, for isUnavailableOffline() and fetch states. */
    query,
  };
}
