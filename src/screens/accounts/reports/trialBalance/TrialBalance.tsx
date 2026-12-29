import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { ScrollView, StyleSheet } from 'react-native';
import { Portal, ProgressBar, SegmentedButtons, Snackbar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { financialReportsApi } from '../../../../api/modules/accounts/financialReports/services';
import type { TrialBalanceParams } from '../../../../api/modules/accounts/financialReports/types';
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
import { periodPrintSize } from '../periodColumns';
import { PeriodSwitches } from '../PeriodFigures';
import { trialBalanceHtml } from './trialBalanceHtml';
import TrialBalanceGroupedOnScreen from './TrialBalanceGroupedOnScreen';
import TrialBalanceOnScreen from './TrialBalanceOnScreen';

const t = dictionary.accounts.reports;
const extras = dictionary.accountsExtra.financialReports;

type FormValues = TrialBalanceParams;
type ViewMode = 'flat' | 'grouped';

const schema = yup.object({
  from: yup.string().required(t.common.fromDateRequired).typeError(t.common.fromDateRequired),
  to: yup.string().required(t.common.toDateRequired).typeError(t.common.toDateRequired),
});

const reportKey = (organizationId: unknown, params: FormValues | null) => [
  'accounts',
  organizationId,
  'reports',
  'trialBalance',
  params,
];

// Port of live-repo accounts/reports/"trial balance"/TrialBalance.jsx: cost centers and period
// filters, the flat and grouped trial balances (loaded together), the Net only / Closing only
// views, their PDF and the backend-built Excel workbooks.
export default function TrialBalance({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const user = authUser?.user;
  const userCostCenters = useMemo(
    () => (authOrganization?.costCenters as CostCenterOption[] | undefined) ?? [],
    [authOrganization?.costCenters]
  );
  const seesAllCostCenters = checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL);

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
      cost_center_ids: seesAllCostCenters
        ? 'all'
        : userCostCenters.map((costCenter) => costCenter.id),
    },
  });
  const fromValue = useWatch({ control, name: 'from' });
  const toValue = useWatch({ control, name: 'to' });

  // A CostCenters:All user starts with nothing selected (their report is already unfiltered); a
  // restricted user's own cost centers are the filter, so they start selected.
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>(() =>
    seesAllCostCenters ? [] : userCostCenters
  );

  // Web keeps these outside the form: they change the view at once, without a reload.
  const [netOnly, setNetOnly] = useState(true);
  const [closingOnly, setClosingOnly] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('flat');
  const grouped = viewMode === 'grouped';

  // ===== Report query: the flat and the grouped trial balance, loaded together =====
  const [applied, setApplied] = useState<FormValues | null>(null);
  const reportQuery = useQuery({
    queryKey: reportKey(organization?.id, applied),
    queryFn: async () => {
      const [report, groupedReport] = await Promise.all([
        financialReportsApi.trialBalance(applied as FormValues),
        financialReportsApi.trialBalanceGrouped(applied as FormValues),
      ]);
      return { report, groupedReport };
    },
    enabled: !!applied,
  });
  const data = reportQuery.data;

  const onFilter = handleSubmit((values) => {
    if (applied && JSON.stringify(applied) === JSON.stringify(values)) void reportQuery.refetch();
    else setApplied(values);
  });

  // ===== Excel (built by the backend) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [showPdf, setShowPdf] = useState(false);

  // WEB-QUIRK: the Excel export and the PDF file name use the filters now in the fields, even
  // before Filter is pressed.
  const exportExcel = async () => {
    setExporting(true);
    try {
      const { from, to, cost_center_ids } = getValues();
      const filters = {
        from,
        to,
        cost_center_ids,
        net_only: netOnly,
        closing_only: closingOnly,
      };
      const buffer = grouped
        ? await financialReportsApi.trialBalanceGroupedExcel(filters)
        : await financialReportsApi.trialBalanceExcel(filters);
      await shareExcel(
        buffer,
        `Trial Balance ${grouped ? 'Grouped ' : ''}${readableDate(from, true)} to ${readableDate(
          to,
          true
        )}.xlsx`
      );
    } catch {
      setNotice(t.common.excelDownloadError);
    } finally {
      setExporting(false);
    }
  };

  const downloadFileName = `Trial Balance${grouped ? ' Grouped' : ''} ${readableDate(
    fromValue,
    true
  )} to ${readableDate(toValue, true)}`;

  const html = useMemo(() => {
    if (!showPdf || !data || !organization) return null;
    const common = { organization, printedBy: user?.name, netOnly, closingOnly };
    return grouped
      ? trialBalanceHtml({ ...common, grouped: true, reportData: data.groupedReport })
      : trialBalanceHtml({ ...common, grouped: false, reportData: data.report });
  }, [showPdf, data, organization, user?.name, netOnly, closingOnly, grouped]);

  return (
    <ReportModal closeLabel={t.common.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.trialBalance.title}</Text>

        <CostCenterMultiSelect
          label={t.trialBalance.costCenterLabel}
          value={costCenters}
          onChange={(picked) => {
            setCostCenters(picked);
            // Clearing sends 'all' for a CostCenters:All user: an empty list matches no cost
            // center on the backend.
            // WEB-QUIRK: a restricted user who clears the field sends [] (a blank report).
            setValue(
              'cost_center_ids',
              picked.length === 0 && seesAllCostCenters
                ? 'all'
                : picked.map((costCenter) => costCenter.id)
            );
          }}
        />
        <DateTimeInput
          label={t.common.from}
          value={fromValue || null}
          minDate={organization?.recording_start_date}
          error={errors.from?.message}
          onChange={(value) =>
            setValue('from', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <DateTimeInput
          label={t.common.to}
          value={toValue || null}
          minDate={organization?.recording_start_date}
          error={errors.to?.message}
          onChange={(value) =>
            setValue('to', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />

        <PeriodSwitches
          netOnly={netOnly}
          closingOnly={closingOnly}
          onNetOnlyChange={setNetOnly}
          onClosingOnlyChange={setClosingOnly}
        />

        {data ? (
          <SegmentedButtons
            value={viewMode}
            onValueChange={(next) => {
              if (next) setViewMode(next as ViewMode);
            }}
            buttons={[
              { value: 'flat', label: t.common.flat },
              { value: 'grouped', label: t.common.grouped },
            ]}
          />
        ) : null}

        <ReportActions
          actionLabel={t.common.filter}
          loading={reportQuery.isFetching}
          onAction={() => void onFilter()}
          onExcel={data ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={data ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          <ReportNotice severity="error" message={extras.loadFailed} />
        ) : data ? (
          grouped ? (
            <TrialBalanceGroupedOnScreen
              key={JSON.stringify(applied)}
              reportData={data.groupedReport}
              organization={organization}
              netOnly={netOnly}
              closingOnly={closingOnly}
            />
          ) : (
            <TrialBalanceOnScreen
              reportData={data.report}
              organization={organization}
              netOnly={netOnly}
              closingOnly={closingOnly}
            />
          )
        ) : null}
      </ScrollView>

      {showPdf && data ? (
        <DocumentViewer
          title={t.trialBalance.title}
          fileName={downloadFileName}
          html={html}
          printSize={periodPrintSize(closingOnly)}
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
