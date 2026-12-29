import React, { useState } from 'react';
import {
  inventoryConsumptionsApi,
  type ConsumptionFilters,
  type InventoryConsumptionRow,
} from '../../../api/modules/procurement/inventoryConsumptions/services';
import { Loading } from '../../../components/common/ScreenState';
import ProsRqList from '../../../components/list/ProsRqList';
import { useStoreProfile } from '../stores/profile/StoreProfileProvider';
import {
  ConsumptionDateFilters,
  ConsumptionNoticeProvider,
  emptyConsumptionFilters,
  useConsumptionKeys,
} from './consumptionShared';
import InventoryConsumptionListItem from './InventoryConsumptionListItem';
import InventoryConsumptionsActionTail from './InventoryConsumptionsActionTail';

// Port of live-repo procurement/inventoryConsumptions/InventoryConsumptionsTab.jsx: the store
// profile's Consumptions tab (GET /stores/{id}/inventory-consumptions). Rows cannot be edited
// here and new consumptions can only use this store, as on web.
export function InventoryConsumptionsTab() {
  const { activeStore } = useStoreProfile();
  const keys = useConsumptionKeys();
  const [filters, setFilters] = useState<ConsumptionFilters>(emptyConsumptionFilters);

  if (!activeStore) return <Loading />;

  return (
    <ConsumptionNoticeProvider>
      <ProsRqList<InventoryConsumptionRow, ConsumptionFilters>
        title=""
        queryKey={keys.list(activeStore.id)}
        fetchPage={(params) =>
          inventoryConsumptionsApi.list({ ...params, storeId: activeStore.id })
        }
        filters={filters}
        emptyFilters={emptyConsumptionFilters}
        onFiltersChange={setFilters}
        filterContent={(value, onChange) => (
          <ConsumptionDateFilters value={value} onChange={onChange} />
        )}
        actionTail={<InventoryConsumptionsActionTail consumptionTab activeStore={activeStore} />}
        renderItem={(inventoryConsumption) => (
          <InventoryConsumptionListItem
            inventoryConsumption={inventoryConsumption}
            consumptionTab
            activeStore={activeStore}
          />
        )}
        keyExtractor={(inventoryConsumption) => String(inventoryConsumption.id)}
        pageSize={10}
      />
    </ConsumptionNoticeProvider>
  );
}
