import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { ScrollView, StyleSheet } from 'react-native';
import { Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import * as yup from 'yup';
import type {
  CashFlowAggregate,
  CashFlowParams,
  CashFlowReport,
} from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import { financialReportsApi } from '../../../../api/modules/accounts/financialReports/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { LANDSCAPE_PRINT_SIZE } from '../../../pos/reports/shared/posReportHtml';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../../../pos/reports/shared/ReportModal';
import ReportNotice from '../../../pos/reports/shared/ReportNotice';
import { cashFlowColumnCount, cashFlowHtml } from './cashFlowHtml';
import CashFlowOnScreen from './CashFlowOnScreen';

const t = dictionary.accounts.reports;
const x = dictionary.accountsExtra.otherReports;

const AGGREGATES: CashFlowAggregate[] = ['day', 'week', 'month', 'quarter', 'year'];

// One column for the whole range, or one per period.
const AGGREGATE_OPTIONS = [
  { value: '', label: x.cashFlow.none },
  ...AGGREGATES.map((unit) => ({ value: unit, label: t.common[unit] })),
];

type FormValues = CashFlowParams;

const schema = yup.object({
  from: yup.string().required(t.common.fromDateRequired).typeError(t.common.fromDateRequired),
  to: yup.string().required(t.common.toDateRequired).typeError(t.common.toDateRequired),
});

export type Props = { onClose: () => void };

// Port of live-repo accounts/reports/"cash flow"/CashFlow.jsx: the Cash Flow Statement (indirect
// method) for a period, optionally split by day, week, month, quarter or year. Opened from the
// reports hub (S7) as a full-screen report.
export default function CashFlow({ onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const userCostCenters = useMemo(
    () => (authOrganization?.costCenters as CostCenterOption[] | undefined) ?? [],
    [authOrganization?.costCenters]
  );
  const canSeeAllCostCenters = checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL);

  // ===== Filters (web useForm) =====
  const {
    control,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      from: dayjs().startOf('year').toISOString(),
      to: dayjs().toISOString(),
      aggregate_by: null,
      cost_center_ids: canSeeAllCostCenters ? 'all' : userCostCenters.map((cc) => cc.id),
    },
  });
  const from = useWatch({ control, name: 'from' });
  const to = useWatch({ control, name: 'to' });
  const aggregateBy = useWatch({ control, name: 'aggregate_by' });
  // Same defaulting rule as the Trial Balance: a CostCenters:All user starts unfiltered, the
  // others with their own cost centers.
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>(() =>
    canSeeAllCostCenters ? [] : userCostCenters
  );

  // ===== Report query =====
  const [applied, setApplied] = useState<FormValues | null>(null);
  const reportQuery = useQuery({
    queryKey: ['accounts', organization?.id, 'reports', 'cashFlow', applied],
    queryFn: () => financialReportsApi.cashFlow<CashFlowReport>(applied as FormValues),
    enabled: !!applied,
    // Web asks the backend again on every Filter.
    staleTime: 0,
  });
  // Web clears the report when a request fails.
  const reportData = reportQuery.isError ? undefined : reportQuery.data;
  const loadError = reportQuery.isError
    ? (isAxiosError(reportQuery.error) && reportQuery.error.response?.data?.message) ||
      x.cashFlow.loadFailed
    : '';

  const onFilter = handleSubmit((values) => {
    if (applied && JSON.stringify(applied) === JSON.stringify(values)) void reportQuery.refetch();
    else setApplied(values);
  });

  // ===== Excel (built by the backend) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [showPdf, setShowPdf] = useState(false);

  // WEB-QUIRK: the Excel filters and both file names use the values now in the filter fields,
  // even when they were changed after the report was loaded.
  const exportExcel = async () => {
    setExporting(true);
    try {
      const filters = getValues();
      const buffer = await financialReportsApi.cashFlowExcel({
        from: filters.from,
        to: filters.to,
        aggregate_by: filters.aggregate_by || undefined,
        cost_center_ids: filters.cost_center_ids,
      });
      await shareExcel(
        buffer,
        `Cash Flow ${readableDate(filters.from, true)} to ${readableDate(filters.to, true)}.xlsx`
      );
    } catch {
      setNotice(x.common.excelDownloadError);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && reportData && organization
        ? cashFlowHtml({ reportData, organization, printedBy: authUser?.user?.name })
        : null,
    [showPdf, reportData, organization, authUser?.user?.name]
  );

  return (
    <ReportModal closeLabel={t.common.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.cashFlow.title}</Text>

        <CostCenterMultiSelect
          label={t.trialBalance.costCenterLabel}
          value={costCenters}
          onChange={(picked) => {
            setCostCenters(picked);
            // WEB-QUIRK: clearing the field sends 'all' only for a CostCenters:All user; anyone
            // else sends an empty list, like web.
            setValue(
              'cost_center_ids',
              picked.length === 0 && canSeeAllCostCenters
                ? 'all'
                : picked.map((costCenter) => costCenter.id)
            );
          }}
        />
        <DateTimeInput
          label={t.common.from}
          value={from || null}
          minDate={organization?.recording_start_date}
          error={errors.from?.message}
          onChange={(value) =>
            setValue('from', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <DateTimeInput
          label={t.common.to}
          value={to || null}
          minDate={organization?.recording_start_date}
          error={errors.to?.message}
          onChange={(value) =>
            setValue('to', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <SelectInput
          label={t.incomeStatement.aggregateBy}
          options={AGGREGATE_OPTIONS}
          value={aggregateBy ?? ''}
          onChange={(option) =>
            setValue(
              'aggregate_by',
              option.value === '' ? null : (option.value as CashFlowAggregate),
              { shouldDirty: true }
            )
          }
        />

        <ReportActions
          actionLabel={t.common.filter}
          loading={reportQuery.isFetching}
          onAction={() => void onFilter()}
          onExcel={reportData ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={reportData ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : loadError ? (
          <ReportNotice severity="error" message={loadError} />
        ) : reportData && organization ? (
          <CashFlowOnScreen
            key={JSON.stringify(applied)}
            reportData={reportData}
            organization={organization}
          />
        ) : null}
      </ScrollView>

      {showPdf && reportData ? (
        <DocumentViewer
          title={x.cashFlow.statementTitle}
          fileName={`Cash Flow ${readableDate(from, true)} to ${readableDate(to, true)}`}
          html={html}
          printSize={cashFlowColumnCount(reportData) > 3 ? LANDSCAPE_PRINT_SIZE : undefined}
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
  progress: { marginTop: 8 },
});
