import React, { useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { outletsApi } from '../../../api/modules/pos/outlets/services';
import type { Outlet as OutletRecord } from '../../../api/modules/pos/outlets/types';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import ProsRqList from '../../../components/list/ProsRqList';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import OutletActionTail from './OutletActionTail';
import OutletListItem from './OutletListItem';
import { outletKeys } from './outletQueries';

const x = dictionary.posExtra.masters;

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

// Port of live-repo pos/outlet/Outlet.tsx (route Outlets): the searchable sales outlets list,
// behind the POS subscription and Outlets:Read.
export function Outlet() {
  const { authOrganization, organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [notice, setNotice] = useState('');

  if (!organizationHasSubscribed(MODULES.POINT_OF_SALE)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.posExtra.masters.access}
        modules={x.access.posModule}
      />
    );
  }

  if (!checkOrganizationPermission([PERMISSIONS.OUTLETS_READ])) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return (
    <>
      <ProsRqList<OutletRecord, Filters>
        title={x.outlets.title}
        queryKey={outletKeys.list(authOrganization?.organization.id)}
        fetchPage={outletsApi.list}
        filters={filters}
        emptyFilters={emptyFilters}
        onFiltersChange={setFilters}
        actionTail={<OutletActionTail onNotice={setNotice} />}
        renderItem={(outlet) => <OutletListItem outlet={outlet} onNotice={setNotice} />}
        keyExtractor={(outlet) => String(outlet.id)}
        pageSize={10}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
