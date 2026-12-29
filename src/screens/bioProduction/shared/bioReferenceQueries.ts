// Port of the reference-data queries live-repo bioProduction screens repeat inline: the farm
// lists (FarmFirstPage, BioDashboard, the masters' farm pickers), a farm's units (BatchForm,
// UnitChoice, MeasurementForm, RoundForm's cost spread), unit groups (useUnitGroups), the
// active measurement parameters and species templates, and the open batches a daily record is
// entered against (RoundForm, ActivityForm).
//
// Each hook answers the list itself (the page's `data`), not the page. The first five are saved
// on the device (persistedQuery) because the offline daily records (measurement, activity and
// weight-sample rounds) need them; the last two are not. Offline with nothing saved, a query
// waits for the network: check isUnavailableOffline() and show
// dictionary.offline.notAvailableOffline.

import { useQuery, type FetchStatus } from '@tanstack/react-query';
import { farmsApi } from '../../../api/modules/bioProduction/farms/services';
import { measurementParametersApi } from '../../../api/modules/bioProduction/measurementParameters/services';
import { productionUnitsApi } from '../../../api/modules/bioProduction/productionUnits/services';
import { roundsApi } from '../../../api/modules/bioProduction/rounds/services';
import { speciesTemplatesApi } from '../../../api/modules/bioProduction/speciesTemplates/services';
import { unitGroupsApi } from '../../../api/modules/bioProduction/unitGroups/services';
import { useAuth } from '../../../auth/AuthProvider';
import { persistedQuery } from '../../../lib/offline/queryPersistence';
import { bioKeys, type RoundBatchesKind } from '../bioQueries';

/** Offline with no saved copy: the query is waiting for the network and has nothing to show. */
export const isUnavailableOffline = (query: { data: unknown; fetchStatus: FetchStatus }) =>
  query.data === undefined && query.fetchStatus === 'paused';

function useOrganizationId() {
  const { authOrganization } = useAuth();
  return authOrganization?.organization.id;
}

// ---- Saved on the device ----

/** Web ['bioActiveFarms']: the active farms the user may see (the server limits the list). */
export function useBioActiveFarms() {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: bioKeys.farms.active(organizationId),
    queryFn: async () => (await farmsApi.list({ status: 'active', limit: 500 })).data,
    enabled: organizationId != null,
    ...persistedQuery,
  });
}

/** Web ['bioMeasurementParameterOptions']: the active measurement parameters. */
export function useBioMeasurementParameterOptions() {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: bioKeys.measurementParameters.options(organizationId),
    queryFn: async () =>
      (await measurementParametersApi.list({ status: 'active', limit: 500 })).data,
    enabled: organizationId != null,
    ...persistedQuery,
  });
}

/** Web ['bioFarmUnits', farmId]: a farm's active production units, with who is in each. */
export function useBioFarmUnits(farmId?: number | null) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: bioKeys.productionUnits.farmUnits(organizationId, farmId ?? null),
    queryFn: async () =>
      (await productionUnitsApi.list({ farm_id: farmId, status: 'active', limit: 2000 })).data,
    enabled: organizationId != null && !!farmId,
    ...persistedQuery,
  });
}

/**
 * Web useUnitGroups(farmId, status) (['bioUnitGroupOptions', farmId, status]): a farm's groups,
 * each after its parent (see unitGroupOptions in useUnitGroups.ts). It waits for a farm, unless
 * `allFarms` asks for every farm's groups while none is chosen (web ProductionUnits' filter).
 */
export function useBioUnitGroupOptions(
  farmId?: number | null,
  status?: 'active',
  { allFarms = false }: { allFarms?: boolean } = {}
) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: bioKeys.unitGroups.options(organizationId, farmId || null, status),
    queryFn: async () =>
      (await unitGroupsApi.list({ farm_id: farmId || undefined, status, limit: 1000 })).data,
    enabled: organizationId != null && (allFarms || !!farmId),
    ...persistedQuery,
  });
}

/**
 * Web ['bioRoundBatches', farmId, kind, productId]: the farm's open batches with live counts.
 * kind 'produce' offers the batches in a bearer stage, 'activity' adds the stage activities due;
 * a product keeps the batches whose species yields it (harvest and produce records).
 * `gcTime: 0` mirrors web RoundForm while it edits a saved record.
 */
export function useBioRoundBatches(
  farmId?: number | null,
  kind: RoundBatchesKind = 'all',
  productId?: number | null,
  { enabled = true, gcTime }: { enabled?: boolean; gcTime?: number } = {}
) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: bioKeys.rounds.batches(
      organizationId,
      farmId ?? null,
      kind,
      kind === 'activity' ? undefined : (productId ?? null)
    ),
    queryFn: () =>
      roundsApi.batches(Number(farmId), {
        ...(kind === 'all' ? {} : { kind }),
        ...(kind !== 'activity' && productId ? { product_id: productId } : {}),
      }),
    enabled: enabled && organizationId != null && !!farmId,
    ...persistedQuery,
    ...(gcTime === undefined ? {} : { gcTime }),
  });
}

// ---- Not saved on the device ----

/** Web ['bioSpeciesTemplateOptions']: the active species templates. */
export function useBioSpeciesTemplateOptions({ enabled = true }: { enabled?: boolean } = {}) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: bioKeys.speciesTemplates.options(organizationId),
    queryFn: async () => (await speciesTemplatesApi.list({ status: 'active', limit: 500 })).data,
    enabled: enabled && organizationId != null,
  });
}

/** Web ['bioFarmOptions']: every farm, active or not (the masters' pickers, report filter). */
export function useBioFarmOptions() {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: bioKeys.farms.options(organizationId),
    queryFn: async () => (await farmsApi.list({ limit: 500 })).data,
    enabled: organizationId != null,
  });
}
