// Port of live-repo production/batches/ProductionBatches.jsx (the page behind Manufacturing ›
// Production Batches; web has no page gate, the menu gates the item): the work-center picker,
// then the chosen work center's production batches (ProductionBatchesContent).

import React from 'react';
import WorkCenterFirstPage from '../shared/WorkCenterFirstPage';
import ProductionBatchesContent from './ProductionBatchesContent';

export function ProductionBatches() {
  return (
    <WorkCenterFirstPage>
      {(workCenter) => <ProductionBatchesContent workCenter={workCenter} />}
    </WorkCenterFirstPage>
  );
}
