// Port of live-repo bioProduction/measurementParameters/MeasurementParameters.tsx: its page gate
// (any of the four measurement parameter permissions). The list is
// MeasurementParametersContent.

import React from 'react';
import BioGate from '../shared/BioGate';
import { BIO_MASTERS } from '../shared/useBioAccess';
import MeasurementParametersContent from './MeasurementParametersContent';

export function BioMeasurementParameters() {
  return (
    <BioGate anyOf={BIO_MASTERS.measurementParameters}>
      <MeasurementParametersContent />
    </BioGate>
  );
}
