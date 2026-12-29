import React from 'react';
import { storesApi } from '../../../api/modules/procurement/stores/services';
import type { Store } from '../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import ProsRqList from '../../../components/list/ProsRqList';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { storesListKey } from './shared/storeKeys';
import StoreActionTail from './StoreActionTail';
import StoreListItem from './StoreListItem';

// Port of live-repo procurement/stores/Stores.tsx: the searchable store list (10 per page).
// Tapping a store opens its profile.
export function Stores() {
  const { authOrganization, checkOrganizationPermission, organizationHasSubscribed } = useAuth();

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
      PERMISSIONS.STORES_READ,
      PERMISSIONS.INVENTORY_TRANSFERS_READ,
      PERMISSIONS.INVENTORY_TRANSFERS_CREATE,
    ])
  ) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  return (
    <ProsRqList<Store, Record<string, never>>
      title={dictionary.procurement.stores.form.labels.listHeader}
      queryKey={storesListKey(authOrganization?.organization.id)}
      fetchPage={storesApi.list}
      filters={{}}
      emptyFilters={{}}
      onFiltersChange={() => undefined}
      pageSize={10}
      actionTail={<StoreActionTail />}
      renderItem={(store) => <StoreListItem store={store} />}
      keyExtractor={(store) => String(store.id)}
    />
  );
}
