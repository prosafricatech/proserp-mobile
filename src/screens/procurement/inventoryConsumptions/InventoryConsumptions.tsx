import React, { useState } from 'react';
import {
  inventoryConsumptionsApi,
  type ConsumptionFilters,
  type InventoryConsumptionRow,
} from '../../../api/modules/procurement/inventoryConsumptions/services';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import ProsRqList from '../../../components/list/ProsRqList';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import {
  ConsumptionDateFilters,
  ConsumptionNoticeProvider,
  emptyConsumptionFilters,
  useConsumptionKeys,
} from './consumptionShared';
import InventoryConsumptionListItem from './InventoryConsumptionListItem';
import InventoryConsumptionsActionTail from './InventoryConsumptionsActionTail';

const t = dictionary.procurementExtra.consumptionsReports.consumptions;

// Port of live-repo procurement/inventoryConsumptions/InventoryConsumptions.jsx (web route
// /procurement/inventoryConsumptions): searchable consumptions, 10 per page. Web's toggled
// From / To pickers and their "Filter Dates" button become the list's filter sheet.
export function InventoryConsumptions() {
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const keys = useConsumptionKeys();
  const [filters, setFilters] = useState<ConsumptionFilters>(emptyConsumptionFilters);

  if (!organizationHasSubscribed(MODULES.PROCUREMENT_AND_SUPPLY)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.procurementExtra.stores.access}
        modules={MODULES.PROCUREMENT_AND_SUPPLY}
      />
    );
  }
  if (
    !checkOrganizationPermission([
      PERMISSIONS.INVENTORY_CONSUMPTIONS_READ,
      PERMISSIONS.INVENTORY_CONSUMPTIONS_CREATE,
    ])
  ) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  return (
    <ConsumptionNoticeProvider>
      <ProsRqList<InventoryConsumptionRow, ConsumptionFilters>
        title={t.title}
        queryKey={keys.list()}
        fetchPage={(params) => inventoryConsumptionsApi.list(params)}
        filters={filters}
        emptyFilters={emptyConsumptionFilters}
        onFiltersChange={setFilters}
        filterContent={(value, onChange) => (
          <ConsumptionDateFilters value={value} onChange={onChange} />
        )}
        actionTail={<InventoryConsumptionsActionTail />}
        renderItem={(inventoryConsumption) => (
          <InventoryConsumptionListItem inventoryConsumption={inventoryConsumption} />
        )}
        keyExtractor={(inventoryConsumption) => String(inventoryConsumption.id)}
        pageSize={10}
      />
    </ConsumptionNoticeProvider>
  );
}
