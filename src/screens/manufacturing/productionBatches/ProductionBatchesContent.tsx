// Port of live-repo production/batches/ProductionBatchesList.jsx (with ProductionBatchesListItem,
// ProductionBatchesActionTail and ProductionBatchesItemAction): the chosen work center's
// production batches, searchable and paged (10 a page, like web's JumboRqList; web sends keyword
// and work_center_id). The work-center picker and web's "Please select a Work Center" are
// WorkCenterFirstPage (ProductionBatches.tsx). Web's ProductionBatchesContext hands the work
// center to the forms; they open in portals, so here it is the `workCenter` prop. Web's currency,
// ledger and product select providers only feed the batch forms, whose pickers load their own
// options here.
//
// The search stays when another work center is picked (web keeps its keyword and swaps the work
// center id). Web shows no title above the list; the add menu sits where a title would be.

import React, { useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { productionBatchesApi } from '../../../api/modules/manufacturing/productionBatches/services';
import type { ProductionBatch, WorkCenter } from '../../../api/modules/manufacturing/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { mfgKeys } from '../manufacturingQueries';
import ProductionBatchesActionTail from './ProductionBatchesActionTail';
import ProductionBatchesListItem from './ProductionBatchesListItem';

export type ProductionBatchesContentProps = {
  /** The work center chosen on the page (WorkCenterFirstPage). */
  workCenter: WorkCenter;
};

// Web has a search box only, no filters.
type Filters = Record<string, never>;
const NO_FILTERS: Filters = {};

export default function ProductionBatchesContent({ workCenter }: ProductionBatchesContentProps) {
  const { authOrganization } = useAuth();

  // Save and delete messages (the form closes and a deleted row leaves the list, so their own
  // snackbars would go with them).
  const [notice, setNotice] = useState('');

  return (
    <>
      <ProsRqList<ProductionBatch, Filters>
        title=""
        queryKey={mfgKeys.productionBatches.list(authOrganization?.organization.id, workCenter.id)}
        fetchPage={(params) =>
          productionBatchesApi.list({ ...params, work_center_id: workCenter.id })
        }
        filters={NO_FILTERS}
        emptyFilters={NO_FILTERS}
        onFiltersChange={() => undefined}
        actionTail={<ProductionBatchesActionTail workCenter={workCenter} onNotice={setNotice} />}
        renderItem={(batch) => (
          <ProductionBatchesListItem batch={batch} workCenter={workCenter} onNotice={setNotice} />
        )}
        keyExtractor={(batch) => String(batch.id)}
        pageSize={10}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
