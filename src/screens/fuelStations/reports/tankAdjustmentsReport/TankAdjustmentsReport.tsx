// Port of live-repo fuelStation/reports/tankAdjustmentsReport/TankAdjustmentsReport.jsx: the tank
// adjustments of the picked stations (none = all the user's stations) over a period, shown as
// web's phone list (TankAdjustmentsReportOnScreen); the PDF (tankAdjustmentsReportHtml in
// DocumentViewer) and the Excel file (built on the device) once there are rows.
// Online only: offline with nothing loaded, it says so instead of waiting.

import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { fuelKeys } from '../../fuelQueries';
import { isUnavailableOffline, useUserStations } from '../../shared/fuelReferenceQueries';
import { printSize } from '../shared/fuelReportHtml';
import { sameFilters, validateFilters, withoutError } from '../shared/reportHelpers';
import StationSelector from '../StationSelector';
import TankAdjustmentsReportOnScreen from './TankAdjustmentsReportOnScreen';
import { TANK_ADJUSTMENTS_PAGE, tankAdjustmentsReportHtml } from './tankAdjustmentsReportHtml';

const t = dictionary.fuelStations.reports.tankAdjustments;
const c = dictionary.fuelStations.reports.common;

const schema = yup.object({
  from: yup.string().required(t.startDateRequired),
  to: yup.string().required(t.endDateRequired),
});

type Params = { fuel_station_ids: number[]; from: string; to: string };

export default function TankAdjustmentsReport({ onClose }: { onClose: () => void }) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const stationsQuery = useUserStations();

  // ===== Filters =====
  const [selectedStations, setSelectedStations] = useState<FuelStation[]>([]);
  const [from, setFrom] = useState<string | null>(() => dayjs().startOf('day').toISOString());
  const [to, setTo] = useState<string | null>(() => dayjs().endOf('day').toISOString());
  const [errors, setErrors] = useState<Record<string, string>>({});
  // The filters the shown report was run with, and the stations' names for the documents.
  const [applied, setApplied] = useState<{ params: Params; stationNames: string } | null>(null);

  const [pdfOpen, setPdfOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  // ===== The report =====
  const reportQuery = useQuery({
    queryKey: fuelKeys.reports.tankAdjustments(organizationId, applied?.params),
    queryFn: () => dippingsApi.tankAdjustmentsReport(applied!.params),
    enabled: organizationId != null && !!applied,
  });
  const rows = reportQuery.data;
  const hasRows = !!rows && rows.length > 0 && !reportQuery.isFetching;
  const offline = isUnavailableOffline(stationsQuery) || isUnavailableOffline(reportQuery);
  const fileName = applied
    ? `${t.title} ${readableDate(applied.params.from)}-${readableDate(applied.params.to)}`
    : t.title;

  const filter = () => {
    const found = validateFilters(schema, { from, to });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    // No station picked means all the user's stations.
    const params: Params = {
      fuel_station_ids: selectedStations.map((station) => station.id),
      from: from!,
      to: to!,
    };
    const stationNames = selectedStations.map((station) => station.name).join(', ');
    if (applied && sameFilters(applied.params, params)) void reportQuery.refetch();
    else setApplied({ params, stationNames });
  };

  // ===== Excel =====
  const exportExcel = async () => {
    if (!applied || !rows || !organization) return;
    setExporting(true);
    try {
      const { exportTankAdjustmentsReportExcel } =
        await import('../../../../lib/excel/exporters/tankAdjustmentsReport');
      const buffer = await exportTankAdjustmentsReportExcel({
        reportData: rows,
        organizationName: organization.name,
        stationNames: applied.stationNames,
        from: applied.params.from,
        to: applied.params.to,
      });
      await shareExcel(buffer, `${fileName}.xlsx`);
    } catch {
      setNotice(c.exportFailed);
    } finally {
      setExporting(false);
    }
  };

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
          <StationSelector
            label={t.stations}
            value={selectedStations.map((station) => station.id)}
            onChange={setSelectedStations}
          />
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
            onExcel={hasRows ? () => void exportExcel() : undefined}
            exportingExcel={exporting}
            onPdf={hasRows ? () => setPdfOpen(true) : undefined}
          />
        </View>

        <View style={styles.results}>
          {reportQuery.isFetching ? <ProgressBar indeterminate /> : null}
          {offline ? (
            <InlineAlert severity="info">{dictionary.offline.notAvailableOffline}</InlineAlert>
          ) : reportQuery.isError ? (
            <InlineAlert severity="error">
              {getErrorMessage(reportQuery.error, c.loadFailed)}
            </InlineAlert>
          ) : reportQuery.isFetching ? null : hasRows ? (
            <TankAdjustmentsReportOnScreen reportData={rows} />
          ) : (
            <InlineAlert severity="info">{applied ? t.noAdjustments : t.selectFilters}</InlineAlert>
          )}
        </View>
      </FullScreenDialog>

      {pdfOpen && hasRows && applied && organization ? (
        <DocumentViewer
          title={t.title}
          fileName={fileName}
          html={tankAdjustmentsReportHtml({
            reportData: rows,
            organization,
            stationNames: applied.stationNames,
            from: applied.params.from,
            to: applied.params.to,
          })}
          printSize={printSize(TANK_ADJUSTMENTS_PAGE)}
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
