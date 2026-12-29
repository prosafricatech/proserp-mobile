import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Checkbox, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import type {
  AgingType,
  ApArAgingData,
  ApArAgingParams,
  CostCenterIds,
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
import ApArAgingOnScreen from './ApArAgingOnScreen';
import { apArAgingHtml } from './apArAgingHtml';
import { hasAgingRows, pruneZeroAgingRows } from './pruneZeroAgingRows';

const t = dictionary.accounts.reports;
const common = dictionary.posExtra.reports.common;

const TYPE_OPTIONS = [
  { value: 'payable', label: t.agingReport.accountsPayable },
  { value: 'receivable', label: t.agingReport.accountsReceivable },
];

export type Props = { onClose: () => void };

// Port of live-repo accounts/reports/agingReport/ApArAgingReport.jsx: what is owed to suppliers
// (A/P) or by customers (A/R) as at a date, split into 30-day aging buckets. Opened from the
// reports hub (S7) and the dashboard (QuickReports tile, DueInvoices "view all").
export default function ApArAgingReport({ onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const userCostCenters = useMemo(
    () => (authOrganization?.costCenters as CostCenterOption[] | undefined) ?? [],
    [authOrganization?.costCenters]
  );
  const canSeeAllCostCenters = checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL);

  // ===== Filters =====
  const [asAt, setAsAt] = useState(() => dayjs().toISOString());
  const [selectedType, setSelectedType] = useState<AgingType>('payable');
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

  // ===== Report query =====
  const [applied, setApplied] = useState<ApArAgingParams | null>(null);
  const reportQuery = useQuery({
    queryKey: ['accounts', organization?.id, 'reports', 'apArAging', applied],
    queryFn: async () =>
      pruneZeroAgingRows(
        await financialReportsApi.apArAging<ApArAgingData>(applied as ApArAgingParams)
      ),
    enabled: !!applied,
    // Web asks the backend again on every Filter.
    staleTime: 0,
  });
  const reportData = reportQuery.data;
  const hasRows = !!reportData && hasAgingRows(reportData.group);

  const onFilter = () => {
    const values: ApArAgingParams = {
      as_at: asAt,
      type: selectedType,
      cost_center_ids: costCenterIds,
      only_stakeholder_linked: onlyStakeholderLinked,
    };
    if (applied && JSON.stringify(applied) === JSON.stringify(values)) void reportQuery.refetch();
    else setApplied(values);
  };

  // WEB-QUIRK: the title and both file names follow the Type now picked, even before Filter
  // loads that type.
  const reportTitle =
    selectedType === 'payable' ? t.agingReport.payableReport : t.agingReport.receivableReport;
  const fileName = `${selectedType === 'payable' ? 'A-P Aging Report' : 'A-R Aging Report'} ${readableDate(
    reportData?.filters?.as_at,
    true
  )}`;

  // ===== Excel (built on the device) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [showPdf, setShowPdf] = useState(false);

  const exportExcel = async () => {
    if (!reportData) return;
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportApArAgingToExcel } = await import('../../../../lib/excel/exporters/apArAging');
      const buffer = await exportApArAgingToExcel({
        reportData,
        authOrganization,
        user: authUser?.user,
      });
      await shareExcel(buffer, `${fileName}.xlsx`);
    } catch {
      // Web does not report the failure.
      setNotice(common.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && reportData && organization
        ? apArAgingHtml({ reportData, organization, printedBy: authUser?.user?.name })
        : null,
    [showPdf, reportData, organization, authUser?.user?.name]
  );

  return (
    <ReportModal closeLabel={t.common.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{reportTitle}</Text>

        <DateTimeInput
          label={t.agingReport.asAt}
          value={asAt}
          minDate={organization?.recording_start_date}
          onChange={(value) => setAsAt(value ?? '')}
        />
        <SelectInput
          label={t.agingReport.type}
          options={TYPE_OPTIONS}
          value={selectedType}
          onChange={(option) => setSelectedType(option.value as AgingType)}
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
        <Checkbox.Item
          label={t.debtorCreditor.stakeholdersOnly}
          status={onlyStakeholderLinked ? 'checked' : 'unchecked'}
          position="leading"
          labelStyle={styles.checkboxLabel}
          style={styles.checkbox}
          onPress={() => setOnlyStakeholderLinked((current) => !current)}
        />

        <ReportActions
          actionLabel={t.common.filter}
          loading={reportQuery.isFetching}
          onAction={onFilter}
          onExcel={hasRows ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={hasRows ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          // Deliberate deviation: web shows nothing when the request fails.
          <ReportNotice severity="error" message={common.loadFailed} />
        ) : reportData && hasRows && organization ? (
          <ApArAgingOnScreen
            key={JSON.stringify(applied)}
            reportData={reportData}
            organization={organization}
          />
        ) : reportData ? (
          <Text style={[styles.empty, { color: palette.textSecondary }]}>
            {t.agingReport.nothingOutstanding}
          </Text>
        ) : null}
      </ScrollView>

      {showPdf && reportData && hasRows ? (
        <DocumentViewer
          title={reportTitle}
          fileName={fileName}
          html={html}
          printSize={LANDSCAPE_PRINT_SIZE}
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
  checkbox: { paddingHorizontal: 0 },
  checkboxLabel: { textAlign: 'left' },
  progress: { marginTop: 8 },
  empty: { textAlign: 'center', marginTop: 24 },
});
