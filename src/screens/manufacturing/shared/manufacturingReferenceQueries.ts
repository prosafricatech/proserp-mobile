// Port of the reference-data queries live-repo production screens repeat inline: the user's work
// centers (ProductionBatches and ProductionReports, ['userWorkCenters', { userId, type }]), and
// the bills of materials the batch form's "Use BOM" reads (ProductionBatchesForm2: ['bomsOptions']
// and billOfMaterialDetails(id)), which the BOM screens' View and Edit read too
// (['billOfMaterialDetails', { id }]). Both slices import them from here, so neither reaches into
// the other's folder.
//
// Manufacturing is online only (user decision, 2026-12-23): nothing here is saved on the device.
// Offline, a query with nothing loaded waits for the network: check isUnavailableOffline() and
// show dictionary.offline.notAvailableOffline instead of a spinner.

import { useQuery } from '@tanstack/react-query';
import { billOfMaterialsApi } from '../../../api/modules/manufacturing/billOfMaterials/services';
import { productionBatchesApi } from '../../../api/modules/manufacturing/productionBatches/services';
import type { BomOption } from '../../../api/modules/manufacturing/types';
import { useAuth } from '../../../auth/AuthProvider';
import { mfgKeys } from '../manufacturingQueries';

// One helper for every Hatua 12 module: offline with nothing loaded, nothing to show.
export { isUnavailableOffline } from '../../bioProduction/shared/bioReferenceQueries';

function useOrganizationId() {
  const { authOrganization } = useAuth();
  return authOrganization?.organization.id;
}

/**
 * Web ['userWorkCenters', { userId, type: 'work center' }]: the work centers the signed-in user
 * works at, with their cost center and stores (GET /pos/user_outlets/{userId}?type=work center).
 */
export function useUserWorkCenters() {
  const organizationId = useOrganizationId();
  const { authUser } = useAuth();
  const userId = authUser?.user?.id;

  return useQuery({
    queryKey: mfgKeys.userWorkCenters(organizationId, userId),
    queryFn: () => productionBatchesApi.userWorkCenters(userId!),
    enabled: organizationId != null && userId != null,
  });
}

/** Web ['bomsOptions']: every BOM as `{ id, bomNo, product_name }` (the "Use BOM" picker). */
export function useBomOptions({ enabled = true }: { enabled?: boolean } = {}) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: mfgKeys.billOfMaterials.options(organizationId),
    queryFn: () => billOfMaterialsApi.options(),
    enabled: enabled && organizationId != null,
  });
}

/** Web's label for a BOM option: `bomNo (product_name)`. */
export const bomOptionLabel = (option: BomOption) => `${option.bomNo} (${option.product_name})`;

/**
 * Web ['billOfMaterialDetails', { id }] (and the imperative billOfMaterialDetails(id) of "Use
 * BOM"): a BOM with its items and their alternatives. Waits while `id` is null.
 */
export function useBomDetails(
  id: number | null | undefined,
  { enabled = true }: { enabled?: boolean } = {}
) {
  const organizationId = useOrganizationId();

  return useQuery({
    queryKey: mfgKeys.billOfMaterials.detail(organizationId, id ?? null),
    queryFn: () => billOfMaterialsApi.show(id!),
    enabled: enabled && organizationId != null && id != null,
  });
}
