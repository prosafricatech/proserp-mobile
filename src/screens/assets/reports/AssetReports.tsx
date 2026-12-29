// Port of live-repo assets/reports/AssetSchedule.tsx (route /assets/reports, the Fixed Asset
// Schedule): its page gates (the Asset Register subscription, then ASSETS_READ). The schedule
// itself is AssetReportsContent.

import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import AssetReportsContent from './AssetReportsContent';

export function AssetReports() {
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();

  if (!organizationHasSubscribed(MODULES.ASSET_REGISTER)) {
    // Web names the module 'Asset Register' in this notice (MODULES.ASSET_REGISTER).
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.posExtra.masters.access}
        modules={MODULES.ASSET_REGISTER}
      />
    );
  }

  if (!checkOrganizationPermission([PERMISSIONS.ASSETS_READ])) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <AssetReportsContent />;
}
