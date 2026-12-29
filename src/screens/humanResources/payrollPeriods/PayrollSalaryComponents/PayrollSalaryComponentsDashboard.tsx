// Port of live-repo payrollPeriods/PayrollSalaryComponents/PayrollSalaryComponentsDashboard.tsx.
// Web renders it inside the HR reports page and (with onClose) from dashboard QuickReports.
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { shareDownloadedFile } from '../../../../api/modules/humanResources/payrollPeriods/download';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import {
  ReportExportButtons,
  ReportHeader,
  ReportPeriodSelects,
  reportMonthNames as monthNames,
  reportStyles,
  reportYearOptions,
} from '../PayrollComparison/payrollReportControls';
import PayrollSalarySummaryReportOnScreen from './PayrollSalarySummaryReportOnScreen';
import { payrollSalarySummaryHtml } from './payrollSalarySummaryHtml';
import type { SalarySummaryResponse } from './salarySummaryTypes';

const t = dictionary.hr.payrollPeriods;
const ts = t.salaryComponents;

type AppliedFilters = {
  fromYear: number;
  fromMonth: number;
  toYear: number;
  toMonth: number;
  costCenterIds: number[];
};

export function PayrollSalaryComponentsDashboard({ onClose }: { onClose?: () => void } = {}) {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;

  const [now] = useState(() => new Date());
  const mainColor = organization?.settings?.main_color || '#2113AD';
  const contrastText = organization?.settings?.contrast_text || '#FFFFFF';

  const [fromYear, setFromYear] = useState(now.getFullYear());
  const [fromMonth, setFromMonth] = useState(now.getMonth() + 1);
  const [toYear, setToYear] = useState(now.getFullYear());
  const [toMonth, setToMonth] = useState(now.getMonth() + 1);
  const [selectedCostCenters, setSelectedCostCenters] = useState<CostCenterOption[]>([]);
  const [showOnScreen, setShowOnScreen] = useState(true);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [notice, setNotice] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>({
    fromYear: now.getFullYear(),
    fromMonth: now.getMonth() + 1,
    toYear: now.getFullYear(),
    toMonth: now.getMonth() + 1,
    costCenterIds: [],
  });

  const costCenterIds = useMemo(
    () => selectedCostCenters.map((costCenter) => Number(costCenter.id)),
    [selectedCostCenters]
  );

  const requestParams = {
    from_year: appliedFilters.fromYear,
    from_month: appliedFilters.fromMonth,
    to_year: appliedFilters.toYear,
    to_month: appliedFilters.toMonth,
    ...(appliedFilters.costCenterIds.length
      ? { cost_center_ids: appliedFilters.costCenterIds }
      : {}),
  };

  // ---- Summary query ----
  const { data, isFetching, isError, error } = useQuery<SalarySummaryResponse>({
    queryKey: [
      'humanResources',
      organizationId,
      'payrollSalaryComponentsSummary',
      appliedFilters.fromYear,
      appliedFilters.fromMonth,
      appliedFilters.toYear,
      appliedFilters.toMonth,
      appliedFilters.costCenterIds.join(','),
    ],
    queryFn: () => payrollPeriodsApi.salaryComponentsSummary(requestParams),
    staleTime: 60_000,
  });

  const handleFilter = () => {
    if (fromYear * 100 + fromMonth > toYear * 100 + toMonth) {
      setNotice(ts.errors.fromAfterTo);
      return;
    }
    setAppliedFilters({ fromYear, fromMonth, toYear, toMonth, costCenterIds });
  };

  // ---- Excel export (server-built workbook) ----
  const handleExcelExport = async () => {
    setIsExportingExcel(true);
    try {
      const file = await payrollPeriodsApi.salaryComponentsSummaryExcel(requestParams);
      // Web saves it as "Payroll Components Summary.xlsx" whatever the server suggests.
      await shareDownloadedFile({ ...file, filename: null }, 'Payroll Components Summary.xlsx');
    } catch (err) {
      setNotice(getErrorMessage(err, ts.errors.exportFailed));
    } finally {
      setIsExportingExcel(false);
    }
  };

  const yearOptions = reportYearOptions(now);
  const appliedCostCenters = selectedCostCenters.filter((cc) =>
    appliedFilters.costCenterIds.includes(Number(cc.id))
  );
  const appliedCostCentersLabel =
    appliedCostCenters.length > 0
      ? appliedCostCenters.map((cc) => cc.name).join(', ')
      : `${organization?.name || ts.all} (${ts.companyWide})`;
  const appliedFrom = `${monthNames[appliedFilters.fromMonth - 1]} ${appliedFilters.fromYear}`;
  const appliedTo = `${monthNames[appliedFilters.toMonth - 1]} ${appliedFilters.toYear}`;
  const appliedPeriodLabel =
    appliedFrom === appliedTo ? appliedFrom : `${appliedFrom} — ${appliedTo}`;

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={reportStyles.content} keyboardShouldPersistTaps="handled">
        <ReportHeader
          title={ts.reportTitle}
          lines={[ts.summaryFor.replace('{period}', appliedPeriodLabel), appliedCostCentersLabel]}
          onClose={onClose}
        />

        {/* ---- Filters ---- */}
        <ReportPeriodSelects
          yearLabel={ts.fromYear}
          monthLabel={ts.fromMonth}
          year={fromYear}
          month={fromMonth}
          yearOptions={yearOptions}
          onYearChange={setFromYear}
          onMonthChange={setFromMonth}
        />
        <ReportPeriodSelects
          yearLabel={ts.toYear}
          monthLabel={ts.toMonth}
          year={toYear}
          month={toMonth}
          yearOptions={yearOptions}
          onYearChange={setToYear}
          onMonthChange={setToMonth}
        />
        <CostCenterMultiSelect
          label={ts.costCenters}
          value={selectedCostCenters}
          onChange={setSelectedCostCenters}
        />
        <View style={reportStyles.actions}>
          <Button mode="contained" onPress={handleFilter}>
            {ts.filter}
          </Button>
          <ReportExportButtons
            exportingExcel={isExportingExcel}
            onExcel={() => void handleExcelExport()}
            onPdf={() => setShowOnScreen((prev) => !prev)}
          />
        </View>

        {/* ---- Results ---- */}
        {isFetching ? <ProgressBar indeterminate /> : null}
        {isError ? (
          <HelperText type="error">{(error as Error)?.message || ts.errors.loadFailed}</HelperText>
        ) : null}
        {!isFetching && !data && !isError ? (
          <Text style={{ color: palette.info }}>{ts.noSummaryData}</Text>
        ) : null}
        {data ? (
          <PayrollSalarySummaryReportOnScreen
            data={data}
            mainColor={mainColor}
            contrastText={contrastText}
          />
        ) : null}
      </ScrollView>

      {onClose ? (
        <View style={[reportStyles.footer, { borderColor: palette.divider }]}>
          <Button mode="outlined" onPress={onClose}>
            {t.common.close}
          </Button>
        </View>
      ) : null}

      {/* Mobile: web swaps the on-screen summary for an inline PDF viewer; the phone opens the
          same document full screen and closing it returns to the summary. */}
      {data && !showOnScreen && organization ? (
        <DocumentViewer
          title={ts.reportTitle}
          fileName={`Payroll Components Summary ${appliedPeriodLabel}`}
          html={payrollSalarySummaryHtml({
            data,
            periodLabel: data?.summary?.period || appliedPeriodLabel,
            selectedCostCenters: appliedCostCenters,
            organization,
          })}
          onDismiss={() => setShowOnScreen(true)}
        />
      ) : null}

      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
        {notice}
      </Snackbar>
    </View>
  );
}

export default PayrollSalaryComponentsDashboard;

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
