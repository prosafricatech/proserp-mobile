// Port of live-repo bioProduction/productionUnits/ProductionUnits.tsx: its page gate (any of the
// four production unit permissions). The list is ProductionUnitsContent.

import React from 'react';
import BioGate from '../shared/BioGate';
import { BIO_MASTERS } from '../shared/useBioAccess';
import ProductionUnitsContent from './ProductionUnitsContent';

export function BioProductionUnits() {
  return (
    <BioGate anyOf={BIO_MASTERS.productionUnits}>
      <ProductionUnitsContent />
    </BioGate>
  );
}
