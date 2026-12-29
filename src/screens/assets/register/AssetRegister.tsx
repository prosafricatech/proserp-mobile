// Port of live-repo assets/register/AssetRegister.tsx (route /assets): its page gates (the
// Asset Register subscription, then ASSETS_READ). The register itself is AssetRegisterContent.

import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import AssetRegisterContent from './AssetRegisterContent';

export function AssetRegister() {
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

  return <AssetRegisterContent />;
}
