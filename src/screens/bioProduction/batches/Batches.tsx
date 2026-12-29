// Port of live-repo bioProduction/batches/Batches.tsx: its page gate (BIO_BATCHES_READ). The
// page (farm picker and the batches list) is BatchesContent.

import React from 'react';
import { PERMISSIONS } from '../../../constants/permissions';
import BioGate from '../shared/BioGate';
import BatchesContent from './BatchesContent';

const READ = [PERMISSIONS.BIO_BATCHES_READ];

export function BioBatches() {
  return (
    <BioGate anyOf={READ}>
      <BatchesContent />
    </BioGate>
  );
}
