import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { grnsApi, type StoreGrn } from '../../../api/modules/procurement/grns/services';
import { useAuth } from '../../../auth/AuthProvider';
import { Loading } from '../../../components/common/ScreenState';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { dictionary } from '../../../i18n';
import { useStoreProfile } from '../stores/profile/StoreProfileProvider';
import GrnsListItem from './GrnsListItem';
import { grnKeys } from './grnQueries';

const t = dictionary.procurementExtra.grns.list;

type Filters = { from: string | null; to: string | null };
const emptyFilters: Filters = { from: null, to: null };

// Port of live-repo procurement/grns/Grns.jsx: the store profile's GRNs tab. Web's toggled
// From / To date pickers and the "Filter Dates" button become the list's filter sheet.
export function Grns(_props: Record<string, never>) {
  const { authOrganization } = useAuth();
  const { activeStore, mainStore } = useStoreProfile();
  const storeId = activeStore?.id ?? mainStore?.id;
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  if (!storeId) return <Loading />;

  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    grnsApi.storeGrns({ ...params, store_id: storeId });

  return (
    <ProsRqList<StoreGrn, Filters>
      title=""
      queryKey={grnKeys.store(authOrganization?.organization.id, storeId)}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      filterContent={(value, onChange) => (
        <View style={styles.filters}>
          <DateTimeInput
            label={t.from}
            value={value.from}
            minDate={authOrganization?.organization.recording_start_date}
            onChange={(from) => onChange({ ...value, from })}
          />
          <DateTimeInput
            label={t.to}
            value={value.to}
            minDate={value.from}
            onChange={(to) => onChange({ ...value, to })}
          />
        </View>
      )}
      renderItem={(grn) => <GrnsListItem grn={grn} />}
      keyExtractor={(grn) => String(grn.id)}
      pageSize={10}
    />
  );
}

const styles = StyleSheet.create({
  filters: { gap: 12 },
});
