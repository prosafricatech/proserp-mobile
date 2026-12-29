// Port of the page inside live-repo bioProduction/rounds/RoundRecords.tsx: FarmFirstPage
// (rounds.titles[mode]) around RecordsList, the daily records of one kind for the chosen farm
// (10 at a time, searchable by record number, limited to a stretch of time to the minute), with
// the button for a new record (RoundActionTail) and each record's menu (RoundListItem). The
// form for the kind is RoundForm, MeasurementForm or ActivityForm. The page gate is
// DailyRecords.tsx. Web's from / to pickers sit beside the search; here they are in the
// list's filter sheet.
//
// Offline (Hatua 12; mobile only): the measurement, activity and weight-sample lists show this
// farm's records kept on the device above the server's (KeptRecords). `outboxItemId` (the
// pending-sync screen's "Fix") opens that kept record's form on its farm, if it is still there
// and refused; the parameter is then cleared so the same link works again.

import type { DrawerNavigationProp } from '@react-navigation/drawer';
import { useNavigation } from '@react-navigation/native';
import dayjs from 'dayjs';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { roundsApi } from '../../../api/modules/bioProduction/rounds/services';
import type { BioFarm, RoundMode, RoundRecord } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { dictionary } from '../../../i18n';
import { useIsOnline } from '../../../lib/offline/connectivity';
import {
  isInScope,
  useOutboxItems,
  useOutboxState,
  type OutboxItem,
} from '../../../lib/offline/outbox';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { bioKeys } from '../bioQueries';
import FarmFirstPage from '../shared/FarmFirstPage';
import { useBioActiveFarms } from '../shared/bioReferenceQueries';
import { useBioAccess } from '../shared/useBioAccess';
import ActivityForm from './ActivityForm';
import KeptRecords from './KeptRecords';
import MeasurementForm from './MeasurementForm';
import RoundActionTail from './RoundActionTail';
import RoundForm from './RoundForm';
import RoundListItem from './RoundListItem';
import RoundNotice from './RoundNotice';
import { isFixable, isOfflineMode, ROUND_OUTBOX_KINDS } from './roundSaves';

const text = dictionary.bioProduction.rounds;

const STAMP = 'YYYY-MM-DD HH:mm:ss';
const NO_KINDS: string[] = [];

/** Web's list filters: the farm, and from / to ('YYYY-MM-DD HH:mm:ss', '' for none). */
type Filters = { farm_id: number; from: string; to: string };

export type DailyRecordsContentProps = {
  mode: RoundMode;
  outboxItemId?: string;
};

export default function DailyRecordsContent({ mode, outboxItemId }: DailyRecordsContentProps) {
  // Every daily-record route takes the same parameters; the page clears the one it was opened with.
  const navigation = useNavigation<DrawerNavigationProp<DrawerParamList, 'BioWeightRecords'>>();
  const { items: keptItems, scope, loaded } = useOutboxState();
  const farmsQuery = useBioActiveFarms();
  // The page shows the messages of its forms and rows (a deleted row unmounts with its own).
  const [notice, setNotice] = useState('');

  // ---- Fixing a kept record ----
  // The record being fixed, as it was when its form opened.
  const [fixing, setFixing] = useState<OutboxItem | null>(null);
  // Opened from pending sync: the page starts over on the record's farm.
  const [pageRequest, setPageRequest] = useState<{ key: string; farmId: number } | null>(null);
  // The route parameter last handled (adjusted while rendering, not in an effect).
  const [seenParam, setSeenParam] = useState<string | undefined>(undefined);

  if (outboxItemId !== seenParam && (outboxItemId === undefined || loaded)) {
    setSeenParam(outboxItemId);
    const item = outboxItemId ? keptItems.find((kept) => kept.id === outboxItemId) : undefined;
    // A record already sent or discarded, of another kind or account, or not refused is ignored.
    if (
      item &&
      isInScope(item, scope) &&
      isOfflineMode(mode) &&
      item.kind === ROUND_OUTBOX_KINDS[mode] &&
      isFixable(item)
    ) {
      setFixing(item);
      setPageRequest({ key: item.id, farmId: Number(item.context.farmId) });
    }
  }

  useEffect(() => {
    if (outboxItemId && seenParam === outboxItemId) {
      navigation.setParams({ outboxItemId: undefined });
    }
  }, [outboxItemId, seenParam, navigation]);

  const fixForm = (item: OutboxItem) => {
    const farmId = Number(item.context.farmId);
    const farm: BioFarm = farmsQuery.data?.find((option) => option.id === farmId) ?? {
      id: farmId,
      name: String(item.context.farmName ?? ''),
      status: 'active',
    };
    const close = () => setFixing(null);

    if (mode === 'measurement') {
      return <MeasurementForm farm={farm} outboxItem={item} onClose={close} onNotice={setNotice} />;
    }
    if (mode === 'activity') {
      return <ActivityForm farm={farm} outboxItem={item} onClose={close} onNotice={setNotice} />;
    }
    return (
      <RoundForm
        mode="weighing"
        farm={farm}
        outboxItem={item}
        onClose={close}
        onNotice={setNotice}
      />
    );
  };

  return (
    <View style={styles.screen}>
      <FarmFirstPage
        key={pageRequest?.key ?? 'records'}
        title={text.titles[mode]}
        requestedFarmId={pageRequest?.farmId}
      >
        {(farm) => <RecordsList mode={mode} farm={farm} onNotice={setNotice} onFix={setFixing} />}
      </FarmFirstPage>

      {fixing && isOfflineMode(mode) ? fixForm(fixing) : null}

      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
        {notice}
      </Snackbar>
    </View>
  );
}

type ListProps = {
  mode: RoundMode;
  farm: BioFarm;
  onNotice: (message: string) => void;
  onFix: (item: OutboxItem) => void;
};

/**
 * Web RecordsList: the list of daily records of one kind for the chosen farm, with a button to
 * record a new one: the same shape as the payments list.
 */
function RecordsList({ mode, farm, onNotice, onFix }: ListProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const canCreate = useBioAccess().records.kind(mode).create;
  const online = useIsOnline();
  // The list can be limited to a stretch of time, to the minute.
  const [range, setRange] = useState({ from: '', to: '' });
  const kept = useOutboxItems({
    kinds: isOfflineMode(mode) ? [ROUND_OUTBOX_KINDS[mode]] : NO_KINDS,
    context: { farmId: farm.id },
  });

  const filters: Filters = { farm_id: farm.id, ...range };
  const emptyFilters: Filters = { farm_id: farm.id, from: '', to: '' };

  // Web adds the kind to every request. The list answers a Laravel page; its page numbers are
  // filled in from the total when missing, so the list knows where it ends.
  const fetchPage = async ({ from, to, ...params }: ProsRqPageRequest<Filters>) => {
    const page = await roundsApi.list({
      ...params,
      kind: mode,
      from: from || undefined,
      to: to || undefined,
    });

    return {
      data: page.data ?? [],
      current_page: page.current_page ?? params.page,
      last_page:
        page.last_page ??
        (page.total != null ? Math.max(1, Math.ceil(page.total / params.limit)) : undefined),
      next_page_url: page.next_page_url,
    };
  };

  const timeFilter = (label: string, value: string, set: (value: string) => void) => (
    <DateTimeInput
      key={label}
      label={label}
      value={value || null}
      clearLabel={text.mobile.clearDate}
      onChange={(iso) => set(iso ? dayjs(iso).format(STAMP) : '')}
    />
  );

  const toolbar =
    kept.length > 0 || !online ? (
      <View style={styles.toolbar}>
        {!online ? <RoundNotice severity="info">{text.outbox.listOffline}</RoundNotice> : null}
        <KeptRecords items={kept} onFix={onFix} />
      </View>
    ) : undefined;

  return (
    <ProsRqList<RoundRecord, Filters>
      title=""
      queryKey={bioKeys.rounds.list(organizationId, mode)}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={(next) => setRange({ from: next.from, to: next.to })}
      filterContent={(value, onChange) => (
        <>
          {timeFilter(text.labels.from, value.from, (from) => onChange({ ...value, from }))}
          {timeFilter(text.labels.to, value.to, (to) => onChange({ ...value, to }))}
        </>
      )}
      pageSize={10}
      searchPlaceholder={text.searchPlaceholder}
      actionTail={
        canCreate ? <RoundActionTail mode={mode} farm={farm} onNotice={onNotice} /> : undefined
      }
      toolbar={toolbar}
      renderItem={(record) => <RoundListItem record={record} farm={farm} onNotice={onNotice} />}
      keyExtractor={(record) => String(record.id)}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: { gap: 8 },
});
