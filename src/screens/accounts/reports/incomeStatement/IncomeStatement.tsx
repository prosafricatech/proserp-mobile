import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { financialReportsApi } from '../../../../api/modules/accounts/financialReports/services';
import type {
  IncomeStatementAggregate,
  IncomeStatementParams,
} from '../../../../api/modules/accounts/financialReports/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../../../pos/reports/shared/ReportModal';
import ReportNotice from '../../../pos/reports/shared/ReportNotice';
import { hasStatementRows } from './incomeStatementData';
import { incomeStatementHtml, incomeStatementPrintSize } from './incomeStatementHtml';
import IncomeStatementOnScreen from './IncomeStatementOnScreen';

const t = dictionary.accounts.reports;
const extras = dictionary.accountsExtra.financialReports;

type CostCenterIds = IncomeStatementParams['cost_center_ids'];
type FormValues = IncomeStatementParams;

const AGGREGATES: IncomeStatementAggregate[] = ['day', 'week', 'month', 'quarter', 'year'];

// Web safeTrim: anything but a string counts as empty.
const safeTrim = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

// Web validationSchema: only the start date is required.
const schema = yup.object({
  from: yup
    .string()
    .transform((value) => safeTrim(value))
    .required(t.incomeStatement.startDateRequired)
    .typeError(t.incomeStatement.startDateRequired),
});

export type Props = {
  onClose: () => void;
  // The dashboard's Profit & Loss card opens the report on its period and cost centers (with
  // aggregate_by null) and loads it straight away.
  from?: string;
  to?: string;
  cost_center_ids?: CostCenterIds;
  aggregate_by?: IncomeStatementAggregate | null;
};

const reportKey = (organizationId: unknown, params: FormValues | null) => [
  'accounts',
  organizationId,
  'reports',
  'incomeStatement',
  params,
];

// Port of live-repo accounts/reports/incomeStatement/IncomeStatement.jsx: cost centers, period
// and aggregation filters, the on-screen statement, its PDF and the Excel export (built on the
// device like web's /api/exports/excel/incomeStatement).
export default function IncomeStatement({
  onClose,
  from,
  to,
  cost_center_ids,
  aggregate_by,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const organization = authOrganization?.organization;
  const user = authUser?.user;

  // Clearing the cost centers sends 'all' for a CostCenters:All user (or their whole accessible
  // list otherwise): an empty list matches no cost center on the backend.
  const allCostCenterIds = useMemo<CostCenterIds>(
    () =>
      checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL)
        ? 'all'
        : ((authOrganization?.costCenters as CostCenterOption[] | undefined)?.map(
            (costCenter) => costCenter.id
          ) ?? []),
    [checkOrganizationPermission, authOrganization?.costCenters]
  );

  // ===== Filters (web useForm) =====
  // WEB-QUIRK: without a `to` prop the form holds the current time (web's picker shows the end
  // of today but sends this value); mobile shows the value it sends.
  const {
    control,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      from: dayjs(from).startOf('day').toISOString(),
      to: dayjs(to).toISOString(),
      cost_center_ids: Array.isArray(cost_center_ids)
        ? cost_center_ids.map((id) => id)
        : allCostCenterIds,
      aggregate_by: aggregate_by || null,
    },
  });
  const fromValue = useWatch({ control, name: 'from' });
  const toValue = useWatch({ control, name: 'to' });
  const aggregateBy = useWatch({ control, name: 'aggregate_by' });
  // Web's selector starts empty, even when the dashboard passed cost centers.
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);

  // ===== Report query =====
  // With every filter passed in (the dashboard), the report loads straight away.
  // WEB-QUIRK: that first load sends the dashboard's from/to as given and 'all' for any
  // non-list cost centers.
  const [applied, setApplied] = useState<FormValues | null>(() =>
    from && to && cost_center_ids
      ? {
          from,
          to,
          cost_center_ids: Array.isArray(cost_center_ids) ? cost_center_ids.map((id) => id) : 'all',
          aggregate_by: aggregate_by ?? null,
        }
      : null
  );
  const reportQuery = useQuery({
    queryKey: reportKey(organization?.id, applied),
    queryFn: () => financialReportsApi.incomeStatement(applied as FormValues),
    enabled: !!applied,
  });
  const reportData = reportQuery.data;
  const hasRows = hasStatementRows(reportData);

  const retrieveReport = (params: FormValues) => {
    if (applied && JSON.stringify(applied) === JSON.stringify(params)) void reportQuery.refetch();
    else setApplied(params);
  };

  const onFilter = handleSubmit((values) => retrieveReport(values));

  // Web reloads as soon as the aggregation changes or is cleared (no validation).
  const changeAggregate = (value: IncomeStatementAggregate | '') => {
    setValue('aggregate_by', value, { shouldValidate: true, shouldDirty: true });
    const { from: fromDate, to: toDate, cost_center_ids: selectedCostCenters } = getValues();
    if (fromDate && toDate) {
      retrieveReport({
        from: fromDate,
        to: toDate,
        cost_center_ids: selectedCostCenters,
        aggregate_by: value === '' ? null : value,
      });
    }
  };

  // ===== Excel (built on the device) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [showPdf, setShowPdf] = useState(false);

  // WEB-QUIRK: the file names use the period of the report on screen, while the Excel export
  // reloads the report with the filters now in the fields (and shows that report).
  const downloadFileName = `Income Statement ${safeTrim(
    readableDate(reportData?.filters?.from)
  )}-${safeTrim(readableDate(reportData?.filters?.to))}`;

  const exportExcel = async () => {
    setExporting(true);
    try {
      const values = getValues();
      const report = await queryClient.fetchQuery({
        queryKey: reportKey(organization?.id, values),
        queryFn: () => financialReportsApi.incomeStatement(values),
      });
      if (!hasStatementRows(report)) return;
      setApplied(values);

      // exceljs is large: load the exporter only when it is needed.
      const { exportIncomeStatementToExcel } =
        await import('../../../../lib/excel/exporters/accountsIncomeStatement');
      const buffer = await exportIncomeStatementToExcel({
        reportData: report,
        authOrganization,
        user,
      });
      await shareExcel(buffer, `${downloadFileName}.xlsx`);
    } catch {
      // Web only logs the failure.
      setNotice(extras.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && reportData && organization
        ? incomeStatementHtml({ reportData, organization, printedBy: user?.name })
        : null,
    [showPdf, reportData, organization, user?.name]
  );

  return (
    <ReportModal closeLabel={t.common.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {t.incomeStatement.title}
        </Text>

        <CostCenterMultiSelect
          label={t.incomeStatement.costCenterLabel}
          value={costCenters}
          onChange={(picked) => {
            setCostCenters(picked);
            setValue(
              'cost_center_ids',
              picked.length ? picked.map((costCenter) => costCenter.id) : allCostCenterIds
            );
          }}
        />
        <DateTimeInput
          label={t.incomeStatement.from}
          value={fromValue || null}
          minDate={organization?.recording_start_date}
          error={errors.from?.message}
          onChange={(value) =>
            setValue('from', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <DateTimeInput
          label={t.incomeStatement.to}
          value={toValue || null}
          minDate={organization?.recording_start_date}
          onChange={(value) =>
            setValue('to', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />

        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {t.incomeStatement.aggregateBy}
          </Text>
          <View style={styles.chips}>
            {AGGREGATES.map((option) => {
              const selected = aggregateBy === option;
              return (
                <Chip
                  key={option}
                  selected={selected}
                  showSelectedOverlay
                  // Like web's select, picking the current option again changes nothing.
                  onPress={() => (selected ? undefined : changeAggregate(option))}
                  // The selected option carries web's clear button.
                  onClose={selected ? () => changeAggregate('') : undefined}
                  closeIconAccessibilityLabel={dictionary.tooltips.clearAggregateOption}
                >
                  {t.common[option]}
                </Chip>
              );
            })}
          </View>
        </View>

        <ReportActions
          actionLabel={t.common.filter}
          loading={reportQuery.isFetching}
          onAction={() => void onFilter()}
          onExcel={hasRows ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={hasRows ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          <ReportNotice severity="error" message={extras.loadFailed} />
        ) : reportData && hasRows ? (
          <IncomeStatementOnScreen key={JSON.stringify(applied)} reportData={reportData} />
        ) : (
          // Like web, the notice also shows before the first load.
          <ReportNotice message={t.common.noDataFound} />
        )}
      </ScrollView>

      {showPdf && reportData ? (
        <DocumentViewer
          title={t.incomeStatement.title}
          fileName={downloadFileName}
          html={html}
          printSize={incomeStatementPrintSize(reportData)}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </ReportModal>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  progress: { marginTop: 8 },
});
