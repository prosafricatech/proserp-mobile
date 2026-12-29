// Port of live-repo assetBookings/AssetBookingCalendar.tsx (route /asset-bookings): its page
// gates (the Asset Bookings subscription, then ASSET_BOOKINGS_READ). The calendar itself is
// AssetBookingsContent.

import React from 'react';
import { useAuth } from '../../auth/AuthProvider';
import AccessNotice from '../../components/common/AccessNotice';
import { MODULES } from '../../constants/modules';
import { PERMISSIONS } from '../../constants/permissions';
import { dictionary } from '../../i18n';
import AssetBookingsContent from './AssetBookingsContent';

export function AssetBookings() {
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();

  if (!organizationHasSubscribed(MODULES.ASSET_BOOKINGS)) {
    // Web names the module 'Asset Bookings' in this notice (MODULES.ASSET_BOOKINGS).
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.posExtra.masters.access}
        modules={MODULES.ASSET_BOOKINGS}
      />
    );
  }

  if (!checkOrganizationPermission([PERMISSIONS.ASSET_BOOKINGS_READ])) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <AssetBookingsContent />;
}
