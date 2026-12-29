// Port of live-repo organizations/accessControlReports/AccessControlReports.tsx (route
// /accessControlReports): its page gate (ACCESS_CONTROL_REPORTS_READ). The reports themselves
// are AccessControlReportsContent.

import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import AccessControlReportsContent from './AccessControlReportsContent';

export function AccessControlReports() {
  const { checkOrganizationPermission } = useAuth();

  if (!checkOrganizationPermission(PERMISSIONS.ACCESS_CONTROL_REPORTS_READ)) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <AccessControlReportsContent />;
}
