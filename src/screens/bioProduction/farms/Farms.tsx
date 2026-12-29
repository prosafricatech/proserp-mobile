// Port of live-repo bioProduction/farms/Farms.tsx: its page gate (any of the four farm
// permissions). The list is FarmsContent.

import React from 'react';
import BioGate from '../shared/BioGate';
import { BIO_MASTERS } from '../shared/useBioAccess';
import FarmsContent from './FarmsContent';

export function BioFarms() {
  return (
    <BioGate anyOf={BIO_MASTERS.farms}>
      <FarmsContent />
    </BioGate>
  );
}
