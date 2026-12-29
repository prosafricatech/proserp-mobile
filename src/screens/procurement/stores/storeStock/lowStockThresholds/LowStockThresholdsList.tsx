import React from 'react';
import {
  lowStockThresholdsApi,
  type LowStockThreshold,
} from '../../../../../api/modules/procurement/stores/lowStockThresholds/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList';
import type { NoticeState } from '../../shared/Notice';
import { lowStockThresholdsKey } from '../../shared/storeKeys';
import LowStockThresholdListItem from './LowStockThresholdListItem';

// Port of live-repo lowStockThresholds/LowStockThresholdsList.jsx: the active store's
// thresholds, searchable, 10 per page.
export default function LowStockThresholdsList({
  storeId,
  onNotice,
}: {
  // The active (or main) store, passed in because this list renders inside the dialog's Portal.
  storeId: number;
  onNotice: (notice: NoticeState) => void;
}) {
  const { authOrganization } = useAuth();

  return (
    <ProsRqList<LowStockThreshold, Record<string, never>>
      title=""
      queryKey={lowStockThresholdsKey(authOrganization?.organization.id, storeId)}
      fetchPage={(params) => lowStockThresholdsApi.list({ ...params, store_id: storeId })}
      filters={{}}
      emptyFilters={{}}
      onFiltersChange={() => undefined}
      pageSize={10}
      renderItem={(lowStockAlert) => (
        <LowStockThresholdListItem lowStockAlert={lowStockAlert} onNotice={onNotice} />
      )}
      keyExtractor={(lowStockAlert) => String(lowStockAlert.id)}
    />
  );
}
