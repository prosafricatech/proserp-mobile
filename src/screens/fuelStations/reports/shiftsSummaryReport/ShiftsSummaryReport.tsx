// Port of live-repo fuelStation/reports/shiftsSummaryReport/ShiftsSummaryReport.tsx: the shifts of
// the picked stations (none = all the user's stations) over a period (To on or after From): fuel
// sold, cash and credit, and each shift (ShiftsSummaryReportOnScreen). Once there is data, the PDF
// (shiftsSummaryReportHtml in DocumentViewer) and the Excel file, which the backend builds.
// Online only: offline with nothing loaded, it says so instead of waiting.

import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import { stationsApi } from '../../../../api/modules/fuelStations/stations/services';
import type {
  FuelStation,
  ShiftsSummaryReportParams,
} from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import ReportActions from '../../../../components/common/ReportActions';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary, format } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { readableDate } from '../../../dashboard/format';
import { fuelKeys } from '../../fuelQueries';
import { isUnavailableOffline, useUserStations } from '../../shared/fuelReferenceQueries';
import { printSize } from '../shared/fuelReportHtml';
import { sameFilters, validateFilters, withoutError } from '../shared/reportHelpers';
import StationSelector from '../StationSelector';
import ShiftsSummaryReportOnScreen from './ShiftsSummaryReportOnScreen';
import { hasShiftsSummaryData } from './shiftsSummaryData';
import { SHIFTS_SUMMARY_PAGE, shiftsSummaryReportHtml } from './shiftsSummaryReportHtml';

const t = dictionary.fuelStations.reports.shiftsSummary;
const c = dictionary.fuelStations.reports.common;

const isValidDate = (value: string | null | undefined) => !value || dayjs(value).isValid();

const schema = yup.object({
  from: yup
    .string()
    .nullable()
    .required(t.fromDateRequired)
    .test('valid', t.invalidDate, isValidDate),
  to: yup
    .string()
    .nullable()
    .required(t.toDateRequired)
    .test('valid', t.invalidDate, isValidDate)
    .test('after-or-same', t.toDateAfterFrom, function (value) {
      const { from } = this.parent as { from?: string | null };
      return !from || !value || !dayjs(value).isBefore(dayjs(from));
    }),
});

export default function ShiftsSummaryReport({ onClose }: { onClose: () => void }) {
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const stationsQuery = useUserStations();

  // ===== Filters =====
  const [selectedStations, setSelectedStations] = useState<FuelStation[]>([]);
  const [from, setFrom] = useState<string | null>(() => dayjs().startOf('day').toISOString());
  const [to, setTo] = useState<string | null>(() => dayjs().endOf('day').toISOString());
  const [errors, setErrors] = useState<Record<string, string>>({});
  // The filters the shown report was run with.
  const [applied, setApplied] = useState<ShiftsSummaryReportParams | null>(null);

  const [pdfOpen, setPdfOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  // ===== The report =====
  const reportQuery = useQuery({
    queryKey: fuelKeys.reports.shiftsSummary(organizationId, applied ?? undefined),
    queryFn: () => stationsApi.shiftsSummaryReport(applied!),
    enabled: organizationId != null && !!applied,
  });
  const reportData = reportQuery.data;
  const hasData = hasShiftsSummaryData(reportData) && !reportQuery.isFetching;
  const offline = isUnavailableOffline(stationsQuery) || isUnavailableOffline(reportQuery);
  const fileName = applied
    ? format(c.excelFileName, {
        title: t.title,
        from: readableDate(applied.from, true),
        to: readableDate(applied.to, true),
      })
    : t.title;

  const filter = () => {
    const found = validateFilters(schema, { from, to });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const params: ShiftsSummaryReportParams = {
      fuel_station_ids: selectedStations.map((station) => station.id),
      from: dayjs(from).toISOString(),
      to: dayjs(to).toISOString(),
    };
    if (applied && sameFilters(applied, params)) void reportQuery.refetch();
    else setApplied(params);
  };

  // ===== Excel (built by the backend) =====
  const downloadExcel = async () => {
    if (!applied) return;
    setExporting(true);
    try {
      const buffer = await stationsApi.shiftsSummaryReportExcel(applied);
      await shareExcel(buffer, `${fileName}.xlsx`);
    } catch (error) {
      setNotice(getErrorMessage(error, c.exportFailed));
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
            label={t.stationsLabel}
            value={selectedStations.map((station) => station.id)}
            onChange={setSelectedStations}
          />
          <DateTimeInput
            label={t.from}
            value={from}
            minDate={organization?.recording_start_date}
            error={errors.from}
            onChange={(value) => {
              setFrom(value);
              setErrors((current) => withoutError(current, 'from'));
            }}
          />
          <DateTimeInput
            label={t.to}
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
            onExcel={hasData ? () => void downloadExcel() : undefined}
            exportingExcel={exporting}
            onPdf={hasData ? () => setPdfOpen(true) : undefined}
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
          ) : reportQuery.isFetching ? null : hasData && reportData && applied ? (
            <ShiftsSummaryReportOnScreen
              reportData={reportData}
              from={applied.from}
              to={applied.to}
            />
          ) : (
            <InlineAlert severity="info">{applied ? t.noData : t.selectFilters}</InlineAlert>
          )}
        </View>
      </FullScreenDialog>

      {pdfOpen && hasData && reportData && applied && organization ? (
        <DocumentViewer
          title={t.title}
          fileName={fileName}
          html={shiftsSummaryReportHtml({
            reportData,
            organization,
            userName: authUser?.user?.name ?? '',
            from: applied.from,
            to: applied.to,
          })}
          printSize={printSize(SHIFTS_SUMMARY_PAGE)}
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
