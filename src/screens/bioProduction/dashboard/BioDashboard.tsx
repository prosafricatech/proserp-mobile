// Port of live-repo bioProduction/dashboard/BioDashboard.tsx: its page gate
// (BIO_DASHBOARD_READ). The title and the dashboard are BioDashboardContent.

import React from 'react';
import { PERMISSIONS } from '../../../constants/permissions';
import BioGate from '../shared/BioGate';
import BioDashboardContent from './BioDashboardContent';

const READ = [PERMISSIONS.BIO_DASHBOARD_READ];

export function BioDashboard() {
  return (
    <BioGate anyOf={READ}>
      <BioDashboardContent />
    </BioGate>
  );
}
