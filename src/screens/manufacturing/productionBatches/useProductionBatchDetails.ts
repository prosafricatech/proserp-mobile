// Port of the details query live-repo production/batches/ProductionBatchesItemAction.jsx runs in
// both of its dialogs (EditBatch and DocumentDialog, web ['showBatchDetails', id]): one batch
// with its outputs, by-products, inventory consumptions and other expenses
// (productionBatchesApi.show, key mfgKeys.productionBatches.detail(org, id)). Online only, like
// all of Manufacturing: nothing is saved on the device.
//
// `batch` is undefined until this open's first load has settled: a copy cached before a save
// loads again first (saves invalidate the key), a fresh copy shows at once. From then on it is
// always the latest details: later reloads, such as the one after a consumption is deleted inside
// the edit form (web setIsConsumptionDeletedInside), replace it without going back to a loader.

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { productionBatchesApi } from '../../../api/modules/manufacturing/productionBatches/services';
import { useAuth } from '../../../auth/AuthProvider';
import { mfgKeys } from '../manufacturingQueries';

export function useProductionBatchDetails(batchId: number) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  const query = useQuery({
    queryKey: mfgKeys.productionBatches.detail(organizationId, batchId),
    queryFn: () => productionBatchesApi.show(batchId),
    enabled: organizationId != null,
  });

  // The first load has settled (adjusted while rendering, not in an effect). A failed reload
  // keeps the last details, so the open form or document stays.
  const [loaded, setLoaded] = useState(false);
  if (!loaded && query.isSuccess && !query.isFetching) setLoaded(true);

  return { query, batch: loaded ? query.data : undefined };
}
