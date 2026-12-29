import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import {
  inventoryTransfersApi,
  type InventoryTransferDirection,
  type InventoryTransferRow,
  type InventoryTransferType,
} from '../../../../api/modules/procurement/inventoryTransfers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { Loading } from '../../../../components/common/ScreenState';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import ProsRqList from '../../../../components/list/ProsRqList/ProsRqList';
import { dictionary } from '../../../../i18n';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import InventoryTransferActionTail from './InventoryTransferActionTail';
import InventoryTransferDirectionSelector from './InventoryTransferDirectionSelector';
import InventoryTransferTypeSelector from './InventoryTransferTypeSelector';
import InventoryTransferListItem from './listItem/InventoryTransferListItem';
import { inventoryTransferKeys } from './shared/storeOpsQueries';

// Port of live-repo stores/[store_id]/inventoryTransfer/InventoryTransfer.jsx: the store
// profile's Inventory Transfers tab. Type and Direction stay on screen like web's toolbar
// selects; the From/To dates sit in the filter sheet (web's filter toggle).

const x = dictionary.procurementExtra.storeOps;

type Filters = {
  type: InventoryTransferType;
  direction: InventoryTransferDirection | null;
  from: string | null;
  to: string | null;
};

export function InventoryTransfer() {
  const { activeStore } = useStoreProfile();
  const { authOrganization } = useAuth();
  const orgId = authOrganization?.organization.id;
  const recordingStart = authOrganization?.organization.recording_start_date ?? null;
  const [filters, setFilters] = useState<Filters>({
    type: 'external',
    direction: null,
    from: null,
    to: null,
  });
  const [notice, setNotice] = useState('');

  if (!activeStore) return <Loading />;

  return (
    <View style={styles.screen}>
      <ProsRqList<InventoryTransferRow, Filters>
        title=""
        queryKey={inventoryTransferKeys.list(orgId, activeStore.id)}
        fetchPage={({ page, limit, keyword, type, from, to }) =>
          inventoryTransfersApi.list({
            store_id: activeStore.id,
            type,
            keyword,
            page,
            limit,
            from,
            to,
          })
        }
        filters={filters}
        // Web "Clear Filters" resets the dates only.
        emptyFilters={{ ...filters, from: null, to: null }}
        onFiltersChange={setFilters}
        pageSize={10}
        keyExtractor={(transfer) => String(transfer.id)}
        renderItem={(transfer) => (
          <InventoryTransferListItem transfer={transfer} type={filters.type} onNotice={setNotice} />
        )}
        actionTail={<InventoryTransferActionTail type={filters.type} onNotice={setNotice} />}
        toolbar={
          <View style={styles.toolbar}>
            <InventoryTransferTypeSelector
              value={filters.type}
              onChange={(type) => setFilters((current) => ({ ...current, type }))}
            />
            {filters.type !== 'cost center change' ? (
              <InventoryTransferDirectionSelector
                value={filters.direction}
                onChange={(direction) => setFilters((current) => ({ ...current, direction }))}
              />
            ) : null}
          </View>
        }
        filterContent={(draft, setDraft) => (
          <>
            <DateTimeInput
              label={x.common.from}
              value={draft.from}
              minDate={recordingStart}
              onChange={(from) => setDraft({ ...draft, from })}
            />
            <DateTimeInput
              label={x.common.to}
              value={draft.to}
              // WEB-QUIRK: web uses dayjs(from) as the minimum, which is "now" until a From
              // date is picked.
              minDate={draft.from ?? dayjs().toISOString()}
              onChange={(to) => setDraft({ ...draft, to })}
            />
          </>
        )}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: { gap: 12 },
});
