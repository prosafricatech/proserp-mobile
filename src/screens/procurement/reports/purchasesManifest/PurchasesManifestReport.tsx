import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import {
  procurementReportsApi,
  type PurchasesManifestParams,
} from '../../../../api/modules/procurement/reports/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import ReportActions from '../../../../components/common/ReportActions';
import { LANDSCAPE_PRINT_SIZE } from '../shared/reportHtml';
import ReportMultiSelect from '../shared/ReportMultiSelect';
import { useReportStakeholders, useUserCostCenters } from '../shared/reportOptions';
import { purchasesManifestHtml } from './purchasesManifestHtml';
import PurchasesManifestOnScreen from './PurchasesManifestOnScreen';

const dict = dictionary.procurement.reports.procurementReports.purchasesManifest;
const extra = dictionary.procurementExtra.consumptionsReports.reports;

const STATUS_VALUES = ['All', 'closed', 'Pending', 'Partially Received', 'Fully Received'];
const STATUS_OPTIONS = STATUS_VALUES.map((value) => ({
  value,
  label: (dict.statusOptions as Record<string, string>)[value],
}));

// Port of live-repo procurement/reports/purchasesManifest/PurchasesManifestReport.tsx: the
// report on screen by default; the PDF toggle opens the document viewer.
export default function PurchasesManifestReport() {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const user = authUser?.user ?? null;
  const userCostCenters = useUserCostCenters();
  const stakeholders = useReportStakeholders();

  // ===== Filters (web useForm defaultValues) =====
  const [from, setFrom] = useState<string | undefined>(() => dayjs().startOf('day').toISOString());
  const [to, setTo] = useState<string | undefined>(() => dayjs().toISOString());
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [stakeholderIds, setStakeholderIds] = useState<number[] | null>(null);
  const [status, setStatus] = useState('All');

  const params: PurchasesManifestParams = {
    from,
    to,
    stakeholder_ids: stakeholderIds,
    // Clearing the pick sends every cost center the user can access, never an empty list.
    cost_center_ids: (costCenters.length ? costCenters : userCostCenters).map((cc) =>
      Number(cc.id)
    ),
    status,
  };

  // ===== Report query =====
  const [applied, setApplied] = useState<PurchasesManifestParams | null>(null);
  const reportQuery = useQuery({
    queryKey: ['procurement', organization?.id, 'reports', 'purchasesManifest', applied],
    queryFn: () => procurementReportsApi.purchasesManifest(applied as PurchasesManifestParams),
    enabled: !!applied,
  });
  const reportData = reportQuery.data;
  const hasItems = !!reportData?.items?.length;

  const onFilter = () => {
    if (applied && JSON.stringify(applied) === JSON.stringify(params)) void reportQuery.refetch();
    else setApplied(params);
  };

  // ===== Documents =====
  const [showPdf, setShowPdf] = useState(false);
  // WEB-QUIRK: the file name uses the dates in the filter fields, even if not applied yet.
  const fileName = `Purchase-Manifest-Report from ${readableDate(from, true)} to ${readableDate(to, true)}`;
  const html = useMemo(
    () =>
      showPdf && reportData && organization
        ? purchasesManifestHtml({
            reportData,
            organization,
            user,
            accessibleCostCenters: userCostCenters,
          })
        : null,
    [showPdf, reportData, organization, user, userCostCenters]
  );

  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const exportExcel = async () => {
    if (!reportData) return;
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportProcurementPurchaseManifest } =
        await import('../../../../lib/excel/exporters/procurementPurchaseManifest');
      const buffer = await exportProcurementPurchaseManifest({
        reportData,
        organizationName: organization?.name ?? '',
        user,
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
        <Text style={[styles.title, { color: palette.textPrimary }]}>{dict.reportTitle}</Text>

        <DateTimeInput
          label={dict.fromDate}
          value={from ?? null}
          onChange={(value) => setFrom(value ?? undefined)}
          minDate={organization?.recording_start_date}
          maxDate={today}
        />
        <DateTimeInput
          label={dict.toDate}
          value={to ?? null}
          onChange={(value) => setTo(value ?? undefined)}
          minDate={organization?.recording_start_date}
          maxDate={today}
        />
        <CostCenterMultiSelect
          label={dict.costCentersAll}
          value={costCenters}
          onChange={setCostCenters}
        />
        <ReportMultiSelect
          label={dict.stakeholders}
          options={stakeholders.options}
          value={stakeholderIds ?? []}
          onChange={setStakeholderIds}
          loading={stakeholders.isLoading}
        />
        <SelectInput
          label={dict.type}
          options={STATUS_OPTIONS}
          value={status}
          onChange={(option) => setStatus(option.value)}
        />

        <ReportActions
          actionLabel={dict.filter}
          loading={reportQuery.isFetching}
          onAction={onFilter}
          onExcel={hasItems ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={hasItems ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          <Text style={{ color: palette.error }}>{dict.errorOccurred}</Text>
        ) : reportData && hasItems ? (
          <PurchasesManifestOnScreen
            reportData={reportData}
            organization={organization}
            accessibleCostCenters={userCostCenters}
          />
        ) : reportData ? (
          <View style={[styles.alert, { borderColor: palette.info }]}>
            <Icon source="information-outline" size={20} color={palette.info} />
            <Text style={[styles.alertText, { color: palette.info }]}>{dict.noRecords}</Text>
          </View>
        ) : null}
      </ScrollView>

      {showPdf && hasItems ? (
        <DocumentViewer
          title={dict.onScreenTitle}
          fileName={fileName}
          html={html}
          onDismiss={() => setShowPdf(false)}
          printSize={LANDSCAPE_PRINT_SIZE}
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
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  alertText: { flex: 1 },
});
