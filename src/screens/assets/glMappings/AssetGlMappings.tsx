// Port of live-repo assets/glMappings/AssetGlMappings.tsx (route /assets/gl-mappings): its page
// gates (the Asset Register subscription, then ASSETS_SETUP or ASSETS_READ). The mappings
// themselves are AssetGlMappingsContent.

import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import AssetGlMappingsContent from './AssetGlMappingsContent';

export function AssetGlMappings() {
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

  if (!checkOrganizationPermission([PERMISSIONS.ASSETS_SETUP, PERMISSIONS.ASSETS_READ])) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <AssetGlMappingsContent />;
}
