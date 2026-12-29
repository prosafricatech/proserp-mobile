// Port of live-repo fuelStation/reports/dippingReport/DippingReport.jsx: one station's dippings
// over a period (station, From and To required; the only station is picked for the user) with
// the Cumulative Deviation and Calculated Stock switches, which only hide columns. Web shows the
// report as its PDF; mobile shows the tables (DippingReportOnScreen) and opens the PDF
// (dippingReportHtml in DocumentViewer, where the switches stay at hand). Excel asks the server
// again with the filters as they are, like web, and builds the workbook on the device.
// Online only: offline with nothing loaded, it says so instead of waiting.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { ProgressBar, Switch, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import { dippingsApi } from '../../../../api/modules/fuelStations/dippings/services';
import type { FuelStation } from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import ReportActions from '../../../../components/common/ReportActions';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import ClearableSelect from '../../../procurement/reports/shared/ClearableSelect';
import { fuelKeys } from '../../fuelQueries';
import { isUnavailableOffline, useUserStations } from '../../shared/fuelReferenceQueries';
import { printSize } from '../shared/fuelReportHtml';
import { sameFilters, validateFilters, withoutError } from '../shared/reportHelpers';
import DippingReportOnScreen from './DippingReportOnScreen';
import { dippingPage, dippingReportHtml } from './dippingReportHtml';

const t = dictionary.fuelStations.reports.dipping;
const c = dictionary.fuelStations.reports.common;

const schema = yup.object({
  fuel_station_id: yup.number().required(t.stationRequired).typeError(t.stationRequired),
  from: yup.string().required(t.startDateRequired).typeError(t.startDateRequired),
  to: yup.string().required(t.endDateRequired).typeError(t.endDateRequired),
});

type Params = {
  fuel_station_id: number;
  from: string;
  to: string;
  with_calculated_stock: 1;
};

export default function DippingReport({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;

  // ===== Stations =====
  const stationsQuery = useUserStations();
  const stations = stationsQuery.data;

  // ===== Filters =====
  const [stationId, setStationId] = useState<number | null>(null);
  const [from, setFrom] = useState<string | null>(() => dayjs().startOf('day').toISOString());
  const [to, setTo] = useState<string | null>(() => dayjs().endOf('day').toISOString());
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Display only: they hide the running figures, the calculation stays the same.
  const [showCumulativeDeviation, setShowCumulativeDeviation] = useState(true);
  const [showCalculatedStock, setShowCalculatedStock] = useState(true);
  // The filters the shown report was run with.
  const [applied, setApplied] = useState<Params | null>(null);

  const [pdfOpen, setPdfOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  // The only station is picked for the user (web: an effect on the stations). Adjusted while
  // rendering, once per stations list.
  const [seenStations, setSeenStations] = useState<FuelStation[] | undefined>(undefined);
  if (stations !== seenStations) {
    setSeenStations(stations);
    if (stations?.length === 1) setStationId(stations[0].id);
  }

  const toggles = { showCumulativeDeviation, showCalculatedStock };

  // ===== The report =====
  const reportQuery = useQuery({
    queryKey: fuelKeys.reports.dipping(organizationId, applied ?? undefined),
    queryFn: () => dippingsApi.dippingReport(applied!),
    enabled: organizationId != null && !!applied,
  });
  const reportData = reportQuery.data?.report_data;
  const hasData = !!reportData && reportData.length > 0;
  const offline = isUnavailableOffline(stationsQuery) || isUnavailableOffline(reportQuery);
  const appliedStation = stations?.find((station) => station.id === applied?.fuel_station_id);

  /** The filters as they are, or null (with the errors shown) when one is missing. */
  const currentParams = (): Params | null => {
    const found = validateFilters(schema, { fuel_station_id: stationId, from, to });
    setErrors(found);
    if (Object.keys(found).length > 0) return null;
    return { fuel_station_id: stationId!, from: from!, to: to!, with_calculated_stock: 1 };
  };

  const filter = () => {
    const params = currentParams();
    if (!params) return;
    if (applied && sameFilters(applied, params)) void reportQuery.refetch();
    else setApplied(params);
  };

  // ===== Excel =====
  // Web fetches the report again with the filters as they are and exports it when it has rows.
  const exportExcel = async () => {
    const params = currentParams();
    const station = stations?.find((item) => item.id === params?.fuel_station_id);
    if (!params || !station || !organization) return;

    setExporting(true);
    try {
      let report;
      try {
        report = await queryClient.fetchQuery({
          queryKey: fuelKeys.reports.dipping(organizationId, params),
          queryFn: () => dippingsApi.dippingReport(params),
        });
      } catch (error) {
        setNotice(getErrorMessage(error, c.loadFailed));
        return;
      }
      // Mobile: web silently does nothing when there is nothing to export.
      if (!report.report_data?.length) {
        setNotice(t.noRecords);
        return;
      }

      try {
        const { exportDippingReportExcel } =
          await import('../../../../lib/excel/exporters/dippingReport');
        const buffer = await exportDippingReportExcel({
          reportData: report.report_data,
          organizationName: organization.name,
          stationName: station.name,
          from: params.from,
          to: params.to,
          showCumulativeDeviation,
          showCalculatedStock,
        });
        await shareExcel(
          buffer,
          `${t.title} ${readableDate(params.from)}-${readableDate(params.to)}.xlsx`
        );
      } catch {
        setNotice(c.exportFailed);
      }
    } finally {
      setExporting(false);
    }
  };

  // ===== Display switches (above the tables and the PDF, as on web) =====
  const switches = (
    <View style={styles.switches}>
      {(
        [
          [t.showCumulativeDeviation, showCumulativeDeviation, setShowCumulativeDeviation],
          [t.showCalculatedStock, showCalculatedStock, setShowCalculatedStock],
        ] as const
      ).map(([label, value, setValue]) => (
        <View key={label} style={styles.switchRow}>
          <Switch value={value} onValueChange={setValue} accessibilityLabel={label} />
          <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>{label}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <>
      <FullScreenDialog
        title={t.title}
        closeLabel={dictionary.tooltips.close}
        onDismiss={onClose}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
      >
        <View style={styles.filters}>
          {stationsQuery.isLoading ? (
            <ActivityIndicator />
          ) : (
            <ClearableSelect
              label={t.station}
              options={(stations ?? []).map((station) => ({
                value: String(station.id),
                label: station.name,
              }))}
              value={stationId === null ? '' : String(stationId)}
              error={errors.fuel_station_id}
              onChange={(option) => {
                setStationId(option ? Number(option.value) : null);
                setErrors((current) => withoutError(current, 'fuel_station_id'));
              }}
            />
          )}
          <DateTimeInput
            label={c.from}
            value={from}
            minDate={organization?.recording_start_date}
            error={errors.from}
            onChange={(value) => {
              setFrom(value);
              setErrors((current) => withoutError(current, 'from'));
            }}
          />
          <DateTimeInput
            label={c.to}
            value={to}
            minDate={organization?.recording_start_date}
            error={errors.to}
            onChange={(value) => {
              setTo(value);
              setErrors((current) => withoutError(current, 'to'));
            }}
          />
          {switches}
          <ReportActions
            actionLabel={t.filter}
            loading={reportQuery.isFetching}
            onAction={filter}
            onExcel={() => void exportExcel()}
            exportingExcel={exporting}
            onPdf={hasData ? () => setPdfOpen(true) : undefined}
          />
        </View>

        <View style={styles.results}>
          {reportQuery.isFetching ? <ProgressBar indeterminate /> : null}
          {offline ? (
            <InlineAlert severity="info">{dictionary.offline.notAvailableOffline}</InlineAlert>
          ) : stationsQuery.isError ? (
            <InlineAlert severity="error">
              {getErrorMessage(stationsQuery.error, c.loadFailed)}
            </InlineAlert>
          ) : reportQuery.isError ? (
            <InlineAlert severity="error">
              {getErrorMessage(reportQuery.error, c.loadFailed)}
            </InlineAlert>
          ) : reportQuery.isFetching ? null : hasData && applied ? (
            <DippingReportOnScreen
              reportData={reportData}
              from={applied.from}
              to={applied.to}
              toggles={toggles}
            />
          ) : (
            // WEB-QUIRK: web shows "no records" before the report is run too.
            <InlineAlert severity="info">{t.noRecords}</InlineAlert>
          )}
        </View>
      </FullScreenDialog>

      {pdfOpen && hasData && applied && organization && appliedStation ? (
        <DocumentViewer
          title={t.title}
          fileName={`${t.title} ${readableDate(applied.from)}-${readableDate(applied.to)}`}
          html={dippingReportHtml({
            reportData,
            organization,
            station: appliedStation,
            from: applied.from,
            to: applied.to,
            toggles,
          })}
          printSize={printSize(dippingPage(toggles))}
          onDismiss={() => setPdfOpen(false)}
          toolbar={
            <View style={[styles.toolbar, { borderColor: palette.divider }]}>{switches}</View>
          }
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  filters: { gap: 10 },
  results: { gap: 12 },
  switches: { gap: 0 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  switchLabel: { flex: 1 },
  toolbar: { paddingHorizontal: 12, borderBottomWidth: 1 },
});
