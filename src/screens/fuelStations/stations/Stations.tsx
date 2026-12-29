// Port of live-repo fuelStation/Stations/Stations.tsx: its page gates (the Fuel Station
// subscription, then FUEL_STATIONS_READ). The list is StationsContent.

import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, language } from '../../../i18n';
import { menuLabel } from '../../../i18n/menu';
import StationsContent from './StationsContent';

export function FuelStations() {
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();

  if (!organizationHasSubscribed(MODULES.FUEL_STATION)) {
    // Web names the module "Fuel Stations" in this notice.
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.procurementExtra.stores.access}
        modules={menuLabel('fuelStations', language)}
      />
    );
  }

  if (!checkOrganizationPermission([PERMISSIONS.FUEL_STATIONS_READ])) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  return <StationsContent />;
}
