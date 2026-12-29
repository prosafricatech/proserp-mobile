import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import {
  stockAdjustmentsApi,
  type StockAdjustmentRow,
} from '../../../../api/modules/procurement/stockAdjustments/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { Loading } from '../../../../components/common/ScreenState';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import ProsRqList from '../../../../components/list/ProsRqList/ProsRqList';
import { dictionary } from '../../../../i18n';
import { stockAdjustmentKeys } from '../inventoryTransfer/shared/storeOpsQueries';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import StockAdjustmentListItem from './StockAdjustmentListItem';
import StockAdjustmentsActionTail from './StockAdjustmentsActionTail';

// Port of live-repo stores/[store_id]/stockAdjustments/StockAdjustments.jsx: the store
// profile's Stock Adjustments tab. Web's From/To filter toggle becomes the filter sheet.

const x = dictionary.procurementExtra.storeOps;

type Filters = { from: string | null; to: string | null };

const EMPTY_FILTERS: Filters = { from: null, to: null };

export function StockAdjustments() {
  const { activeStore } = useStoreProfile();
  const { authOrganization } = useAuth();
  const orgId = authOrganization?.organization.id;
  const recordingStart = authOrganization?.organization.recording_start_date ?? null;
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [notice, setNotice] = useState('');

  if (!activeStore) return <Loading />;

  return (
    <View style={styles.screen}>
      <ProsRqList<StockAdjustmentRow, Filters>
        title=""
        queryKey={stockAdjustmentKeys.list(orgId, activeStore.id)}
        fetchPage={({ page, limit, keyword, from, to }) =>
          stockAdjustmentsApi.list({ store_id: activeStore.id, keyword, page, limit, from, to })
        }
        filters={filters}
        emptyFilters={EMPTY_FILTERS}
        onFiltersChange={setFilters}
        pageSize={10}
        keyExtractor={(adjustment) => String(adjustment.id)}
        renderItem={(adjustment) => (
          <StockAdjustmentListItem stockAdjustment={adjustment} onNotice={setNotice} />
        )}
        actionTail={<StockAdjustmentsActionTail onNotice={setNotice} />}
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
});
