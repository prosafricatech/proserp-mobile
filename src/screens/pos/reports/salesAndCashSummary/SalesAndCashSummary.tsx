import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Portal, ProgressBar, Snackbar, Switch, Text } from 'react-native-paper';
import { financialReportsApi } from '../../../../api/modules/accounts/financialReports/services';
import type { SalesAndCashSummaryParams } from '../../../../api/modules/accounts/financialReports/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../shared/ReportModal';
import ReportNotice from '../shared/ReportNotice';
import { useUserCostCenters } from '../shared/reportOptions';
import { salesAndCashSummaryHtml } from './salesAndCashSummaryHtml';
import SalesAndCashSummaryOnScreen from './SalesAndCashSummaryOnScreen';

const form = dictionary.pos.forms.reports.salesAndCashSummary;
const common = dictionary.posExtra.reports.common;

// Port of live-repo pos/reports/salesAndCashSummary/SalesAndCashSummary.tsx: the period's revenue,
// where the money was collected, credit sales and receipts, and payments made.
export default function SalesAndCashSummary({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const userCostCenters = useUserCostCenters();

  // ===== Filters (web useForm defaultValues) =====
  const [from, setFrom] = useState(() => dayjs().startOf('day').toISOString());
  const [to, setTo] = useState(() => dayjs().endOf('day').toISOString());
  // The picker starts empty, and an empty pick means every cost center the user can access
  // (an empty list would match none on the backend).
  const [picked, setPicked] = useState<CostCenterOption[]>([]);
  const costCenters = picked.length > 0 ? picked : userCostCenters;
  const costCenterIds = costCenters.map((costCenter) => costCenter.id);
  const [separateCreditSales, setSeparateCreditSales] = useState(false);

  // ===== Report query =====
  const [applied, setApplied] = useState<SalesAndCashSummaryParams | null>(null);
  const reportQuery = useQuery({
    queryKey: ['pos', organization?.id, 'salesAndCashSummary', applied],
    queryFn: () => financialReportsApi.salesAndCashSummary(applied as SalesAndCashSummaryParams),
    enabled: !!applied,
  });
  const reportData = reportQuery.data;

  const retrieveReport = (params: SalesAndCashSummaryParams) => {
    if (applied && JSON.stringify(applied) === JSON.stringify(params)) void reportQuery.refetch();
    else setApplied(params);
  };

  // ===== Excel (built by the backend) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [showPdf, setShowPdf] = useState(false);

  // WEB-QUIRK: the Excel filters, the PDF period and cost centers and both file names use the
  // values now in the filter fields.
  const exportExcel = async () => {
    setExporting(true);
    try {
      const buffer = await financialReportsApi.salesAndCashSummaryExcel({
        from,
        to,
        cost_center_ids: costCenterIds,
        separate_credit_sales: separateCreditSales,
      });
      await shareExcel(
        buffer,
        `Sales And Cash Summary From ${readableDate(from, true)} To ${readableDate(to, true)}.xlsx`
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
        ? salesAndCashSummaryHtml({
            reportData,
            organization,
            printedBy: authUser?.user?.name,
            from,
            to,
            costCenters,
            separateCreditSales,
          })
        : null,
    [
      showPdf,
      reportData,
      organization,
      authUser?.user?.name,
      from,
      to,
      costCenters,
      separateCreditSales,
    ]
  );

  return (
    <ReportModal closeLabel={form.labels.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{form.title}</Text>

        {/* WEB-QUIRK: changing the cost centers or a date loads the report straight away,
            before Filter is pressed. */}
        <CostCenterMultiSelect
          label={form.labels.costCenters}
          value={picked}
          onChange={(value) => {
            setPicked(value);
            const ids = (value.length > 0 ? value : userCostCenters).map((cc) => cc.id);
            retrieveReport({ from, to, cost_center_ids: ids });
          }}
        />
        <DateTimeInput
          label={form.labels.fromDate}
          value={from}
          minDate={organization?.recording_start_date}
          onChange={(value) => {
            const fromValue = value ?? '';
            setFrom(fromValue);
            retrieveReport({ from: fromValue, to, cost_center_ids: costCenterIds });
          }}
        />
        <DateTimeInput
          label={form.labels.toDate}
          value={to}
          minDate={from}
          onChange={(value) => {
            const toValue = value ?? '';
            setTo(toValue);
            retrieveReport({ from, to: toValue, cost_center_ids: costCenterIds });
          }}
        />

        {reportData ? (
          <View style={styles.switchRow}>
            <Text style={[styles.flex, { color: palette.textPrimary }]}>
              {form.labels.separateCreditSales}
            </Text>
            <Switch
              value={separateCreditSales}
              onValueChange={setSeparateCreditSales}
              accessibilityLabel={form.labels.separateCreditSales}
            />
          </View>
        ) : null}

        <ReportActions
          actionLabel={form.labels.filter}
          loading={reportQuery.isFetching}
          onAction={() => retrieveReport({ from, to, cost_center_ids: costCenterIds })}
          onExcel={reportData ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={reportData ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          <ReportNotice severity="error" message={common.loadFailed} />
        ) : reportData && organization ? (
          <SalesAndCashSummaryOnScreen
            reportData={reportData}
            organization={organization}
            separateCreditSales={separateCreditSales}
          />
        ) : null}
      </ScrollView>

      {showPdf && reportData ? (
        <DocumentViewer
          title={form.title}
          fileName={`Sales And Cash Summary From ${readableDate(from, true)} To ${readableDate(to, true)}`}
          html={html}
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
  flex: { flex: 1 },
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progress: { marginTop: 8 },
});
