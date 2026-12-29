// Port of live-repo fuelStation/reports/FuelVouchersReport/FuelVouchersReport.tsx: the fuel
// vouchers over a period (To on or after From), optionally of one station, and of one client
// (with or without its receipts) or of some expense ledgers; picking one hides the other, as on
// web. The vouchers show on screen (FuelVouchersReportOnScreen); the PDF (fuelVouchersReportHtml in
// DocumentViewer) and the Excel file (asked again with the filters as they are, built on the
// device) as on web. Online only: offline with nothing loaded, it says so instead of waiting.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Checkbox, ProgressBar } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import { stationsApi } from '../../../../api/modules/fuelStations/stations/services';
import type { FuelVouchersReportParams } from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import ReportActions from '../../../../components/common/ReportActions';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { ledgerLabel, useLedgerSelectOptions } from '../../../../components/form/LedgerSelect';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { readableDate } from '../../../dashboard/format';
import { useStakeholderOptions } from '../../../pos/reports/shared/reportOptions';
import ClearableSelect from '../../../procurement/reports/shared/ClearableSelect';
import ReportMultiSelect from '../../../procurement/reports/shared/ReportMultiSelect';
import { fuelKeys } from '../../fuelQueries';
import { isUnavailableOffline, useUserStations } from '../../shared/fuelReferenceQueries';
import { printSize } from '../shared/fuelReportHtml';
import { sameFilters, validateFilters, withoutError } from '../shared/reportHelpers';
import FuelVouchersReportOnScreen from './FuelVouchersReportOnScreen';
import { FUEL_VOUCHERS_PAGE, fuelVouchersReportHtml } from './fuelVouchersReportHtml';
import type { FuelVouchersFilters } from './fuelVouchersLayout';

const t = dictionary.fuelStations.reports.fuelVouchers;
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

/** Web's query: the filters with the empty ones left out. */
const requestOf = (params: FuelVouchersReportParams) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== null && value !== undefined)
  ) as FuelVouchersReportParams;

export default function FuelVouchersReport({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;

  // ===== Filter choices =====
  const stationsQuery = useUserStations();
  const stations = stationsQuery.data;
  const { options: stakeholderOptions, isLoading: loadingStakeholders } = useStakeholderOptions();
  const { ledgers: expenseLedgers, isLoading: loadingLedgers } = useLedgerSelectOptions({
    allowedGroups: ['Expenses'],
  });

  // ===== Filters =====
  // WEB-QUIRK: From and To both start at the present moment (web dayjs()), not the day's bounds.
  const [from, setFrom] = useState<string | null>(() => dayjs().toISOString());
  const [to, setTo] = useState<string | null>(() => dayjs().toISOString());
  const [stationId, setStationId] = useState<number | null>(null);
  const [stakeholderId, setStakeholderId] = useState<number | null>(null);
  const [expenseLedgerIds, setExpenseLedgerIds] = useState<number[]>([]);
  const [withReceipts, setWithReceipts] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // The filters the shown report was run with, and how the documents print them.
  const [applied, setApplied] = useState<{
    params: FuelVouchersReportParams;
    filters: FuelVouchersFilters;
  } | null>(null);

  const [pdfOpen, setPdfOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  // Web filterBy: a client hides the expenses (and offers With Receipts); expenses hide the client.
  const filterBy = stakeholderId
    ? 'stakeholder'
    : expenseLedgerIds.length > 0
      ? 'expense_ledger'
      : '';

  // ===== The report =====
  const reportQuery = useQuery({
    queryKey: fuelKeys.reports.fuelVouchers(organizationId, applied?.params),
    queryFn: () => stationsApi.fuelVouchersReport(applied!.params),
    enabled: organizationId != null && !!applied,
  });
  const reportData = reportQuery.data;
  const hasData = !!reportData && reportData.length > 0 && !!applied;
  const offline = isUnavailableOffline(stationsQuery) || isUnavailableOffline(reportQuery);

  /** The filters as they are (and as the documents print them), or null with the errors shown. */
  const currentFilters = () => {
    const found = validateFilters(schema, { from, to });
    setErrors(found);
    if (Object.keys(found).length > 0) return null;

    const params = requestOf({
      station_id: stationId,
      from: dayjs(from).toISOString(),
      to: dayjs(to).toISOString(),
      stakeholder_id: stakeholderId,
      expense_ledger_ids: expenseLedgerIds.length > 0 ? expenseLedgerIds : null,
      with_receipts: withReceipts ? 1 : 0,
    });
    const filters: FuelVouchersFilters = {
      from: readableDate(params.from),
      to: readableDate(params.to),
      stationName: stations?.find((station) => station.id === stationId)?.name ?? '',
      stakeholder_name:
        stakeholderOptions.find((option) => option.value === stakeholderId)?.chipLabel ?? '',
      expense_ledger_ids: params.expense_ledger_ids ?? null,
      with_receipts: params.with_receipts,
    };
    return { params, filters };
  };

  const filter = () => {
    const next = currentFilters();
    if (!next) return;
    if (applied && sameFilters(applied.params, next.params)) void reportQuery.refetch();
    else setApplied(next);
  };

  // ===== Excel =====
  // Web fetches the vouchers again with the filters as they are and exports them when there are any.
  const exportExcel = async () => {
    const next = currentFilters();
    if (!next) return;

    setExporting(true);
    try {
      let vouchers;
      try {
        vouchers = await queryClient.fetchQuery({
          queryKey: fuelKeys.reports.fuelVouchers(organizationId, next.params),
          queryFn: () => stationsApi.fuelVouchersReport(next.params),
        });
      } catch (error) {
        setNotice(getErrorMessage(error, c.loadFailed));
        return;
      }
      // Mobile: web silently does nothing when there is nothing to export.
      if (!vouchers?.length) {
        setNotice(t.noVouchers);
        return;
      }

      try {
        const { exportFuelVouchersExcel } =
          await import('../../../../lib/excel/exporters/fuelVouchers');
        const buffer = await exportFuelVouchersExcel({
          fuelVouchers: vouchers,
          filters: next.filters,
        });
        await shareExcel(buffer, `${t.title} ${next.filters.from}-${next.filters.to}.xlsx`);
      } catch {
        setNotice(c.exportFailed);
      }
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
              onChange={(option) => setStationId(option ? Number(option.value) : null)}
            />
          )}
          {filterBy === '' || filterBy === 'stakeholder' ? (
            loadingStakeholders ? (
              <ActivityIndicator />
            ) : (
              <ClearableSelect
                label={t.client}
                options={stakeholderOptions.map((option) => ({
                  value: String(option.value),
                  label: option.label,
                }))}
                value={stakeholderId === null ? '' : String(stakeholderId)}
                onChange={(option) => {
                  setStakeholderId(option ? Number(option.value) : null);
                  // With Receipts only goes with a client.
                  if (!option) setWithReceipts(false);
                }}
              />
            )
          ) : null}
          {filterBy === 'stakeholder' ? (
            <Checkbox.Item
              label={t.withReceipts}
              status={withReceipts ? 'checked' : 'unchecked'}
              onPress={() => setWithReceipts((value) => !value)}
              position="leading"
              mode="android"
              style={styles.checkbox}
            />
          ) : null}
          {filterBy === '' || filterBy === 'expense_ledger' ? (
            <ReportMultiSelect
              label={t.expense}
              loading={loadingLedgers}
              options={expenseLedgers.map((ledger) => ({
                id: ledger.id,
                label: ledgerLabel(ledger),
              }))}
              value={expenseLedgerIds}
              onChange={(ids) => {
                setExpenseLedgerIds(ids);
                setWithReceipts(false);
              }}
            />
          ) : null}
          <ReportActions
            actionLabel={t.filter}
            loading={reportQuery.isFetching}
            onAction={filter}
            onExcel={() => void exportExcel()}
            exportingExcel={exporting}
            onPdf={hasData && !reportQuery.isFetching ? () => setPdfOpen(true) : undefined}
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
          ) : reportQuery.isFetching ? null : hasData ? (
            <FuelVouchersReportOnScreen reportData={reportData} filters={applied.filters} />
          ) : (
            <InlineAlert severity="info">{applied ? t.noVouchers : t.selectFilters}</InlineAlert>
          )}
        </View>
      </FullScreenDialog>

      {pdfOpen && hasData && organization ? (
        <DocumentViewer
          title={t.title}
          fileName={`${t.title} ${applied.filters.from}-${applied.filters.to}`}
          html={fuelVouchersReportHtml({ reportData, organization, filters: applied.filters })}
          printSize={printSize(FUEL_VOUCHERS_PAGE)}
          onDismiss={() => setPdfOpen(false)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  filters: { gap: 10 },
  results: { gap: 12 },
  checkbox: { paddingHorizontal: 0, minHeight: 44 },
});
