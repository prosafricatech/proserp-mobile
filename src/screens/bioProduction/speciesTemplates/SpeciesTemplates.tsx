// Port of live-repo bioProduction/speciesTemplates/SpeciesTemplates.tsx: its page gate (any of
// the four species template permissions). The list is SpeciesTemplatesContent.

import React from 'react';
import BioGate from '../shared/BioGate';
import { BIO_MASTERS } from '../shared/useBioAccess';
import SpeciesTemplatesContent from './SpeciesTemplatesContent';

export function BioSpeciesTemplates() {
  return (
    <BioGate anyOf={BIO_MASTERS.speciesTemplates}>
      <SpeciesTemplatesContent />
    </BioGate>
  );
}
