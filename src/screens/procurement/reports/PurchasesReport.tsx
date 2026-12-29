import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  procurementReportsApi,
  type PurchasesReportParams,
} from '../../../api/modules/procurement/reports/services';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { useCurrencies } from '../../masters/currencies/currencyQueries';
import { purchasesReportHtml } from './purchasesReportHtml';
import ClearableSelect from './shared/ClearableSelect';
import ReportActions from '../../../components/common/ReportActions';
import { LANDSCAPE_PRINT_SIZE } from './shared/reportHtml';
import ReportMultiSelect from './shared/ReportMultiSelect';
import { useReportStakeholders, useUserCostCenters } from './shared/reportOptions';

const dict = dictionary.procurement.reports.procurementReports.purchasesReport;
const extra = dictionary.procurementExtra.consumptionsReports.reports;

// Port of live-repo procurement/reports/PurchasesReport.jsx. Web shows the report only as a PDF
// under the filters; mobile opens that PDF in the document viewer after each Filter.
export default function PurchasesReport() {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const userCostCenters = useUserCostCenters();
  const currencies = useCurrencies();
  const stakeholders = useReportStakeholders();
  const baseCurrency = currencies.find((currency) => !!currency.is_base);

  // ===== Filters (web useForm defaultValues) =====
  const [stakeholderIds, setStakeholderIds] = useState<number[]>([]);
  const [from, setFrom] = useState<string | null>(() => dayjs().startOf('day').toISOString());
  const [to, setTo] = useState<string | null>(() => dayjs().toISOString());
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  // Undefined until the user picks one: web then preselects the only currency, if there is one.
  const [currencyPick, setCurrencyPick] = useState<{ id: number | null } | undefined>();
  const currencyId =
    currencyPick !== undefined
      ? currencyPick.id
      : currencies.length === 1
        ? Number(currencies[0].id)
        : '';

  const params: PurchasesReportParams = {
    from,
    to,
    stakeholder_ids: stakeholderIds,
    // Clearing the pick sends every cost center the user can access, never an empty list.
    cost_center_ids: (costCenters.length ? costCenters : userCostCenters).map((cc) =>
      Number(cc.id)
    ),
    currency_id: currencyId,
  };

  // ===== Report query =====
  const [applied, setApplied] = useState<PurchasesReportParams | null>(null);
  const [showDocument, setShowDocument] = useState(false);
  const reportQuery = useQuery({
    queryKey: ['procurement', organization?.id, 'reports', 'purchasesReport', applied],
    queryFn: () => procurementReportsApi.purchasesReport(applied as PurchasesReportParams),
    enabled: !!applied,
  });
  const reportData = reportQuery.data;
  const hasOrders = !!reportData?.orders?.length;

  const onFilter = () => {
    if (applied && JSON.stringify(applied) === JSON.stringify(params)) void reportQuery.refetch();
    else setApplied(params);
    setShowDocument(true);
  };

  // ===== Documents =====
  const landscape = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_REPORTS);
  const userName = authUser?.user?.name ?? '';
  const fileName = `Purchases Report ${readableDate(reportData?.filters?.from)}-${readableDate(reportData?.filters?.to)}`;
  const documentVisible = showDocument && hasOrders && !reportQuery.isFetching;
  const html = useMemo(
    () =>
      documentVisible && reportData && organization
        ? purchasesReportHtml({
            reportData,
            organization,
            accessibleCostCenters: userCostCenters,
            userName,
            baseCurrency,
            landscape,
          })
        : null,
    [documentVisible, reportData, organization, userCostCenters, userName, baseCurrency, landscape]
  );

  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const exportExcel = async () => {
    if (!reportData) return;
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportProcurementPurchasesReport } =
        await import('../../../lib/excel/exporters/procurementPurchasesReport');
      const buffer = await exportProcurementPurchasesReport({
        reportData,
        baseCurrency,
        organizationName: organization?.name ?? '',
        userName,
      });
      await shareExcel(buffer, `${fileName}.xlsx`);
    } catch {
      setNotice(extra.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const today = dayjs().toISOString();

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{dict.title}</Text>

        <ReportMultiSelect
          label={dict.suppliers}
          options={stakeholders.options}
          value={stakeholderIds}
          onChange={setStakeholderIds}
          loading={stakeholders.isLoading}
        />
        <DateTimeInput
          label={dict.fromDate}
          value={from}
          onChange={setFrom}
          minDate={organization?.recording_start_date}
          maxDate={today}
        />
        <DateTimeInput
          label={dict.toDate}
          value={to}
          onChange={setTo}
          minDate={organization?.recording_start_date}
          maxDate={today}
        />
        <CostCenterMultiSelect
          label={dict.costAndProfitCenters}
          value={costCenters}
          onChange={setCostCenters}
        />
        <ClearableSelect
          label={dict.currency}
          options={currencies.map((currency) => ({
            value: String(currency.id),
            label: `${currency.name} (${currency.symbol})`,
          }))}
          value={currencyId === '' || currencyId === null ? '' : String(currencyId)}
          onChange={(option) => setCurrencyPick({ id: option ? Number(option.value) : null })}
        />

        <ReportActions
          actionLabel={dict.filter}
          loading={reportQuery.isFetching}
          onAction={onFilter}
          onExcel={hasOrders ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={hasOrders ? () => setShowDocument(true) : undefined}
        />

        {reportQuery.isFetching ? <ProgressBar indeterminate style={styles.progress} /> : null}
        {reportQuery.isError && !reportQuery.isFetching ? (
          <Text style={{ color: palette.error }}>
            {getErrorMessage(reportQuery.error, extra.loadFailed)}
          </Text>
        ) : null}
      </ScrollView>

      {documentVisible ? (
        <DocumentViewer
          title={dict.title}
          fileName={fileName}
          html={html}
          onDismiss={() => setShowDocument(false)}
          printSize={landscape ? LANDSCAPE_PRINT_SIZE : undefined}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  progress: { marginTop: 8 },
});
