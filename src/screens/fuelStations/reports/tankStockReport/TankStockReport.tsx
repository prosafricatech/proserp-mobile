// Port of live-repo fuelStation/reports/tankStockReport/TankStockReport.jsx: one station's tank
// stock per day over a period (station, From and To required; the only station is picked for the
// user). Web shows the report as its PDF; mobile shows the tables (TankStockReportOnScreen) and
// opens the PDF (tankStockReportHtml in DocumentViewer). Excel exports the report on screen,
// built on the device. Online only: offline with nothing loaded, it says so instead of waiting.

import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { ProgressBar } from 'react-native-paper';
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
import { readableDate } from '../../../dashboard/format';
import ClearableSelect from '../../../procurement/reports/shared/ClearableSelect';
import { fuelKeys } from '../../fuelQueries';
import { isUnavailableOffline, useUserStations } from '../../shared/fuelReferenceQueries';
import { printSize } from '../shared/fuelReportHtml';
import { sameFilters, validateFilters, withoutError } from '../shared/reportHelpers';
import TankStockReportOnScreen from './TankStockReportOnScreen';
import { TANK_STOCK_PAGE, tankStockReportHtml } from './tankStockReportHtml';

const t = dictionary.fuelStations.reports.tankStock;
const c = dictionary.fuelStations.reports.common;

const schema = yup.object({
  fuel_station_id: yup.number().required(t.stationRequired).typeError(t.stationRequired),
  from: yup.string().required(t.startDateRequired),
  to: yup.string().required(t.endDateRequired),
});

type Params = { fuel_station_id: number; from: string; to: string };

export default function TankStockReport({ onClose }: { onClose: () => void }) {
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

  // ===== The report =====
  const reportQuery = useQuery({
    queryKey: fuelKeys.reports.tankStock(organizationId, applied ?? undefined),
    queryFn: () => dippingsApi.tankStockReport(applied!),
    enabled: organizationId != null && !!applied,
  });
  const reportData = reportQuery.data?.report_data;
  const hasData = !!reportData && reportData.length > 0;
  const offline = isUnavailableOffline(stationsQuery) || isUnavailableOffline(reportQuery);
  const appliedStation = stations?.find((station) => station.id === applied?.fuel_station_id);
  const fileName = applied
    ? `${t.title} ${readableDate(applied.from)}-${readableDate(applied.to)}`
    : t.title;

  const filter = () => {
    const found = validateFilters(schema, { fuel_station_id: stationId, from, to });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const params: Params = { fuel_station_id: stationId!, from: from!, to: to! };
    if (applied && sameFilters(applied, params)) void reportQuery.refetch();
    else setApplied(params);
  };

  // ===== Excel =====
  // The report on screen, as web exports the last report it fetched.
  const exportExcel = async () => {
    if (!applied || !reportData || !appliedStation || !organization) return;
    setExporting(true);
    try {
      const { exportTankStockReportExcel } =
        await import('../../../../lib/excel/exporters/tankStockReport');
      const buffer = await exportTankStockReportExcel({
        reportData,
        organizationName: organization.name,
        stationName: appliedStation.name,
        from: applied.from,
        to: applied.to,
      });
      await shareExcel(buffer, `${fileName}.xlsx`);
    } catch {
      setNotice(c.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const ready = !!applied && !!reportData && !reportQuery.isFetching;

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
          <ReportActions
            actionLabel={t.filter}
            loading={reportQuery.isFetching}
            onAction={filter}
            // Web's Excel button does nothing until a report has been fetched.
            onExcel={ready ? () => void exportExcel() : undefined}
            exportingExcel={exporting}
            onPdf={ready && hasData ? () => setPdfOpen(true) : undefined}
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
            <TankStockReportOnScreen reportData={reportData} from={applied.from} to={applied.to} />
          ) : (
            <InlineAlert severity="info">{applied ? t.noTanks : t.selectFilters}</InlineAlert>
          )}
        </View>
      </FullScreenDialog>

      {pdfOpen && hasData && applied && organization && appliedStation ? (
        <DocumentViewer
          title={t.title}
          fileName={fileName}
          html={tankStockReportHtml({
            reportData,
            organization,
            station: appliedStation,
            from: applied.from,
            to: applied.to,
          })}
          printSize={printSize(TANK_STOCK_PAGE)}
          onDismiss={() => setPdfOpen(false)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  filters: { gap: 10 },
  results: { gap: 12 },
});
