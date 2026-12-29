// Port of live-repo assets/depreciationRuns/DepreciationRuns.tsx (route
// /assets/depreciation-runs): its page gates (the Asset Register subscription, then ASSETS_READ
// or ASSETS_DEPRECIATE). The runs themselves are DepreciationRunsContent.

import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import DepreciationRunsContent from './DepreciationRunsContent';

export function DepreciationRuns() {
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

  if (!checkOrganizationPermission([PERMISSIONS.ASSETS_READ, PERMISSIONS.ASSETS_DEPRECIATE])) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <DepreciationRunsContent />;
}
