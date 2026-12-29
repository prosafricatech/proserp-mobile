// Port of live-repo bioProduction/unitGroups/UnitGroups.tsx: its page gate (any of the four unit
// group permissions). The page (the "Cost by group" report button and the list) is
// UnitGroupsContent.

import React from 'react';
import BioGate from '../shared/BioGate';
import { BIO_MASTERS } from '../shared/useBioAccess';
import UnitGroupsContent from './UnitGroupsContent';

export function BioUnitGroups() {
  return (
    <BioGate anyOf={BIO_MASTERS.unitGroups}>
      <UnitGroupsContent />
    </BioGate>
  );
}
