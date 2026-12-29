// Port of live-repo assets/reports/AssetSchedule.tsx below its page gates (AssetReports.tsx): the
// Fixed Asset Schedule. From (the start of the year), To (today) and "show details"; Run asks the
// server every time it is pressed, as web does, and the schedule (AssetScheduleTable) shows under
// the inputs, in the same card as on web. Excel comes from the backend for the dates on screen
// (web sends no "details" with it); web has no PDF.
//
// - Web keeps the last schedule on screen while a new run loads, and so does mobile. A failed run
//   shows its message under the buttons (web: a snackbar).
// - Assets are online only: without network a run waits, and the screen says so.

import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Checkbox, Portal, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  assetReportsApi,
  type AssetScheduleParams,
} from '../../../api/modules/assets/reports/services';
import { useAuth } from '../../../auth/AuthProvider';
import InlineAlert from '../../../components/common/InlineAlert';
import ReportActions from '../../../components/common/ReportActions';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { assetKeys } from '../assetQueries';
import AssetScheduleTable from './AssetScheduleTable';

const t = dictionary.assets.reports.schedule;
const m = dictionary.assets.reports.mobile;

// Web's file name (AssetSchedule's download, and its BFF route's Content-Disposition).
const EXCEL_FILE_NAME = 'Fixed Asset Schedule.xlsx';

// Web keeps the dates as YYYY-MM-DD; the date fields work in ISO strings.
const isoOf = (date: string) => dayjs(date).toISOString();
const dateOf = (iso: string) => dayjs(iso).format('YYYY-MM-DD');

export default function AssetReportsContent() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // ===== Inputs (web: the start of the year, today, no details) =====
  const [from, setFrom] = useState(() => dayjs().startOf('year').format('YYYY-MM-DD'));
  const [to, setTo] = useState(() => dayjs().format('YYYY-MM-DD'));
  const [detailed, setDetailed] = useState(false);
  const [notice, setNotice] = useState('');

  // ===== Schedule (web runReport) =====
  // The inputs of the last Run. Nothing loads before the first Run and nothing refetches on its
  // own: web asks the server only when Run is pressed.
  const [ran, setRan] = useState<AssetScheduleParams | null>(null);
  const scheduleQuery = useQuery({
    queryKey: assetKeys.reports.schedule(organizationId, ran ?? undefined),
    queryFn: () => assetReportsApi.schedule(ran!),
    enabled: organizationId != null && ran != null,
    staleTime: 0,
    refetchOnReconnect: false,
    placeholderData: keepPreviousData,
  });

  const run = () => {
    // The same inputs keep the same query: ask again, as web does on every press.
    if (ran && ran.from === from && ran.to === to && ran.detailed === detailed) {
      void scheduleQuery.refetch();
    } else {
      setRan({ from, to, detailed });
    }
  };

  // ===== Excel (web downloadExcel: the backend's workbook for the dates on screen) =====
  const excel = useMutation({
    mutationFn: async (dates: Pick<AssetScheduleParams, 'from' | 'to'>) => {
      const buffer = await assetReportsApi.scheduleExcel(dates);
      await shareExcel(buffer, EXCEL_FILE_NAME);
    },
    onError: (error) => setNotice(getErrorMessage(error, m.excelFailed)),
  });

  const schedule = scheduleQuery.data;
  // Offline the run waits for the network (and goes on by itself when it is back).
  const waitingForNetwork = scheduleQuery.fetchStatus === 'paused';
  const failed = scheduleQuery.isError && !scheduleQuery.isFetching;

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {t.title}
        </Text>

        <View style={[styles.card, { backgroundColor: palette.paper }]}>
          {/* ===== Inputs ===== */}
          <DateTimeInput
            label={t.labels.from}
            value={isoOf(from)}
            withTime={false}
            onChange={(value) => {
              if (value) setFrom(dateOf(value));
            }}
          />
          <DateTimeInput
            label={t.labels.to}
            value={isoOf(to)}
            withTime={false}
            onChange={(value) => {
              if (value) setTo(dateOf(value));
            }}
          />
          <Checkbox.Item
            label={t.labels.showDetails}
            status={detailed ? 'checked' : 'unchecked'}
            onPress={() => setDetailed((on) => !on)}
            position="leading"
            style={styles.checkbox}
          />
          <ReportActions
            actionLabel={t.buttons.run}
            loading={scheduleQuery.isFetching}
            onAction={run}
            onExcel={() => excel.mutate({ from, to })}
            exportingExcel={excel.isPending}
          />

          {waitingForNetwork ? (
            <InlineAlert severity="info">{dictionary.offline.notAvailableOffline}</InlineAlert>
          ) : null}
          {failed ? (
            <InlineAlert severity="error">
              {getErrorMessage(scheduleQuery.error, m.loadFailed)}
            </InlineAlert>
          ) : null}

          {/* ===== Schedule ===== */}
          {schedule ? <AssetScheduleTable schedule={schedule} /> : null}
        </View>
      </ScrollView>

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
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.bold },
  card: { borderRadius: 12, padding: 12, gap: 10 },
  checkbox: { paddingHorizontal: 0 },
});
