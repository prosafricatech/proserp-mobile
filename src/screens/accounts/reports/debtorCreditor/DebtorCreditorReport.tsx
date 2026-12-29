import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Portal, ProgressBar, Snackbar, Switch, Text } from 'react-native-paper';
import * as yup from 'yup';
import type {
  CostCenterIds,
  DebtorCreditorData,
  DebtorCreditorParams,
  DebtorCreditorType,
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
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../../../pos/reports/shared/ReportModal';
import ReportNotice from '../../../pos/reports/shared/ReportNotice';
import { periodPrintSize } from '../periodColumns';
import { debtorCreditorHtml, debtorCreditorTitle } from './debtorCreditorHtml';
import DebtorCreditorOnScreen from './DebtorCreditorOnScreen';

const t = dictionary.accounts.reports;
const common = dictionary.posExtra.reports.common;

const TYPE_OPTIONS = [
  { value: 'creditors', label: t.debtorCreditor.creditors },
  { value: 'debtors', label: t.debtorCreditor.debtors },
];

type FormValues = { from: string; to: string };

const schema = yup.object({
  from: yup.string().required(t.common.fromDateRequired).typeError(t.common.fromDateRequired),
  to: yup.string().required(t.common.toDateRequired).typeError(t.common.toDateRequired),
});

// The report request, and which of the two reports it is for.
type AppliedReport = { type: DebtorCreditorType; params: DebtorCreditorParams };

export type Props = { onClose: () => void };

// A web FormControlLabel + Switch.
function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.switchRow}>
      <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

// Port of live-repo accounts/reports/debtorCreditor/DebtorCreditorReport.jsx: what customers owe
// (debtors) or what is owed to suppliers (creditors) for a period, as the Accounts Receivable /
// Payable group tree. Net only and Closing only change the view of a loaded report without
// asking the backend again. Opened from the reports hub (S7) and the dashboard.
export default function DebtorCreditorReport({ onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const userCostCenters = useMemo(
    () => (authOrganization?.costCenters as CostCenterOption[] | undefined) ?? [],
    [authOrganization?.costCenters]
  );
  const canSeeAllCostCenters = checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL);

  // ===== Filters =====
  const [selectedType, setSelectedType] = useState<DebtorCreditorType>('creditors');
  const {
    control,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      from: dayjs().startOf('year').toISOString(),
      to: dayjs().toISOString(),
    },
  });
  const from = useWatch({ control, name: 'from' });
  const to = useWatch({ control, name: 'to' });
  // A CostCenters:All user who hasn't deliberately filtered sends the literal 'all', not every
  // cost center id (the PDF/Excel then show "All" instead of listing every cost center).
  const [costCenterIds, setCostCenterIds] = useState<CostCenterIds>(() =>
    canSeeAllCostCenters ? 'all' : userCostCenters.map((costCenter) => costCenter.id)
  );
  // Web pre-selects nothing for a CostCenters:All user, the user's own cost centers otherwise.
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>(() =>
    canSeeAllCostCenters ? [] : userCostCenters
  );
  const [onlyStakeholderLinked, setOnlyStakeholderLinked] = useState(false);
  const [includeZeroBalances, setIncludeZeroBalances] = useState(false);
  const [netOnly, setNetOnly] = useState(true);
  const [closingOnly, setClosingOnly] = useState(true);

  // ===== Report query =====
  const [applied, setApplied] = useState<AppliedReport | null>(null);
  const reportQuery = useQuery({
    queryKey: ['accounts', organization?.id, 'reports', 'debtorsCreditors', applied],
    queryFn: () => {
      const { type, params } = applied as AppliedReport;
      return type === 'debtors'
        ? financialReportsApi.debtors<DebtorCreditorData>(params)
        : financialReportsApi.creditors<DebtorCreditorData>(params);
    },
    enabled: !!applied,
    // Web asks the backend again on every Filter.
    staleTime: 0,
  });
  const reportData = reportQuery.isError ? undefined : reportQuery.data;
  const hasRoot = !!(reportData?.debtors || reportData?.creditors);

  const onFilter = handleSubmit((values) => {
    const next: AppliedReport = {
      type: selectedType,
      params: {
        from: values.from,
        to: values.to,
        cost_center_ids: costCenterIds,
        only_stakeholder_linked: onlyStakeholderLinked,
        include_zero_balances: includeZeroBalances,
      },
    };
    if (applied && JSON.stringify(applied) === JSON.stringify(next)) void reportQuery.refetch();
    else setApplied(next);
  });

  // WEB-QUIRK: the heading follows the Type now picked, even before Filter loads that type; the
  // document title and the file names follow the loaded report.
  const reportTitle =
    selectedType === 'debtors' ? t.debtorCreditor.debtorsReport : t.debtorCreditor.creditorsReport;
  const fileTitle = reportData?.debtors ? 'Debtors Report' : 'Creditors Report';

  // ===== Excel (built on the device) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [showPdf, setShowPdf] = useState(false);

  const exportExcel = async () => {
    if (!reportData) return;
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportDebtorsOrCreditorsToExcel } =
        await import('../../../../lib/excel/exporters/debtorsOrCreditors');
      const buffer = await exportDebtorsOrCreditorsToExcel({
        reportData,
        authOrganization,
        user: authUser?.user,
        netOnly,
        closingOnly,
      });
      await shareExcel(
        buffer,
        `${fileTitle} ${readableDate(reportData.filters?.from ?? undefined, true)} to ${readableDate(
          reportData.filters?.to ?? undefined,
          true
        )}.xlsx`
      );
    } catch {
      // Web only logs the failure.
      setNotice(common.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && reportData && organization
        ? debtorCreditorHtml({
            reportData,
            organization,
            printedBy: authUser?.user?.name,
            netOnly,
            closingOnly,
          })
        : null,
    [showPdf, reportData, organization, authUser?.user?.name, netOnly, closingOnly]
  );

  return (
    <ReportModal closeLabel={t.common.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{reportTitle}</Text>

        <SelectInput
          label={t.debtorCreditor.type}
          options={TYPE_OPTIONS}
          value={selectedType}
          onChange={(option) => setSelectedType(option.value as DebtorCreditorType)}
        />
        <DateTimeInput
          label={t.debtorCreditor.from}
          value={from || null}
          minDate={organization?.recording_start_date}
          error={errors.from?.message}
          onChange={(value) =>
            setValue('from', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <DateTimeInput
          label={t.debtorCreditor.to}
          value={to || null}
          minDate={organization?.recording_start_date}
          error={errors.to?.message}
          onChange={(value) =>
            setValue('to', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <CostCenterMultiSelect
          label={t.trialBalance.costCenterLabel}
          value={costCenters}
          onChange={(picked) => {
            setCostCenters(picked);
            // Clearing back to nothing resubmits 'all' for a CostCenters:All user (or their
            // full accessible list otherwise): an empty list matches no cost center.
            setCostCenterIds(
              picked.length === 0
                ? canSeeAllCostCenters
                  ? 'all'
                  : userCostCenters.map((costCenter) => costCenter.id)
                : picked.map((costCenter) => costCenter.id)
            );
          }}
        />

        <SwitchRow
          label={t.debtorCreditor.stakeholdersOnly}
          value={onlyStakeholderLinked}
          onChange={setOnlyStakeholderLinked}
        />
        <SwitchRow
          label={t.debtorCreditor.showZeroBalances}
          value={includeZeroBalances}
          onChange={setIncludeZeroBalances}
        />
        <SwitchRow label={t.common.netOnly} value={netOnly} onChange={setNetOnly} />
        <SwitchRow label={t.common.closingOnly} value={closingOnly} onChange={setClosingOnly} />

        <ReportActions
          actionLabel={t.common.filter}
          loading={reportQuery.isFetching}
          onAction={() => void onFilter()}
          onExcel={reportData ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={hasRoot ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          // Deliberate deviation: web keeps its progress bar running when the request fails.
          <ReportNotice severity="error" message={common.loadFailed} />
        ) : reportData && hasRoot && organization ? (
          <DebtorCreditorOnScreen
            key={JSON.stringify(applied)}
            reportData={reportData}
            organization={organization}
            netOnly={netOnly}
            closingOnly={closingOnly}
          />
        ) : null}
      </ScrollView>

      {showPdf && reportData && hasRoot ? (
        <DocumentViewer
          title={debtorCreditorTitle(reportData)}
          fileName={`${fileTitle} ${readableDate(
            reportData.filters?.from ?? undefined
          )} to ${readableDate(reportData.filters?.to ?? undefined)}`}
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  switchLabel: { flexShrink: 1, marginRight: 12 },
  progress: { marginTop: 8 },
});
