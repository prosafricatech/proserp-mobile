// Port of live-repo payrollPeriods/PayrollComparison/PayrollComparisonDashboard.tsx.
// Web renders it inside the HR reports page; with onClose it carries its own close buttons.
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { shareDownloadedFile } from '../../../../api/modules/humanResources/payrollPeriods/download';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import type {
  ComparisonGroupDiffItem,
  ComparisonMetric,
  ComparisonResponse,
} from './comparisonTypes';
import { payrollComparisonHtml } from './payrollComparisonHtml';
import {
  ReportExportButtons,
  ReportHeader,
  ReportPeriodSelects,
  reportMoney as money,
  reportMonthNames as monthNames,
  reportStyles,
  reportYearOptions,
} from './payrollReportControls';

const t = dictionary.hr.payrollPeriods;
const tc = t.comparison;

type AppliedFilters = {
  periodAYear: number;
  periodAMonth: number;
  periodBYear: number;
  periodBMonth: number;
  costCenterIds: number[];
};

// Web DiffCell: "—" for no change, otherwise an arrow chip (up = warning, down = success).
function DiffCell({ diff, pctChange }: { diff: number; pctChange: number | null }) {
  const { palette } = useAppTheme();
  if (diff === 0) {
    return <Text style={[styles.diffNone, { color: palette.textSecondary }]}>—</Text>;
  }
  const isUp = diff > 0;
  const color = isUp ? palette.warning : palette.success;
  return (
    <Chip
      compact
      mode="outlined"
      icon={isUp ? 'arrow-up' : 'arrow-down'}
      style={[styles.diffChip, { borderColor: color }]}
      textStyle={{ color, fontSize: 12 }}
    >
      {`${money(Math.abs(diff))}${pctChange !== null ? ` (${Math.abs(pctChange)}%)` : ''}`}
    </Chip>
  );
}

// One table row stacked as a card line: label, then A / B / difference.
function ComparisonRow({
  label,
  metric,
  periodALabel,
  periodBLabel,
}: {
  label: string;
  metric: ComparisonMetric;
  periodALabel: string;
  periodBLabel: string;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <Text style={[styles.rowLabel, { color: palette.textPrimary }]}>{label}</Text>
      <View style={styles.values}>
        <View style={styles.value}>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {periodALabel}
          </Text>
          <Text style={{ color: palette.textPrimary }}>{money(metric.period_a)}</Text>
        </View>
        <View style={styles.value}>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {periodBLabel}
          </Text>
          <Text style={{ color: palette.textPrimary }}>{money(metric.period_b)}</Text>
        </View>
      </View>
      <View style={styles.diffRow}>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {tc.difference}
        </Text>
        <DiffCell diff={metric.diff} pctChange={metric.pct_change} />
      </View>
    </View>
  );
}

function GroupTable({
  title,
  rows,
  periodALabel,
  periodBLabel,
}: {
  title: string;
  rows?: ComparisonGroupDiffItem[];
  periodALabel: string;
  periodBLabel: string;
}) {
  const { palette } = useAppTheme();
  if (!rows || rows.length === 0) return null;
  return (
    <View style={[reportStyles.card, { borderColor: palette.divider }]}>
      <Text style={[styles.groupTitle, { color: palette.textPrimary }]}>{title}</Text>
      {rows.map((row) => (
        <ComparisonRow
          key={`${title}-${row.type_id ?? row.type_name}`}
          label={row.type_name}
          metric={row}
          periodALabel={periodALabel}
          periodBLabel={periodBLabel}
        />
      ))}
    </View>
  );
}

export function PayrollComparisonDashboard({ onClose }: { onClose?: () => void } = {}) {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const organizationId = authOrganization?.organization.id;

  const [now] = useState(() => new Date());
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const [periodAYear, setPeriodAYear] = useState(lastMonthDate.getFullYear());
  const [periodAMonth, setPeriodAMonth] = useState(lastMonthDate.getMonth() + 1);
  const [periodBYear, setPeriodBYear] = useState(now.getFullYear());
  const [periodBMonth, setPeriodBMonth] = useState(now.getMonth() + 1);
  const [selectedCostCenters, setSelectedCostCenters] = useState<CostCenterOption[]>([]);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [showOnScreen, setShowOnScreen] = useState(true);
  const [notice, setNotice] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>({
    periodAYear: lastMonthDate.getFullYear(),
    periodAMonth: lastMonthDate.getMonth() + 1,
    periodBYear: now.getFullYear(),
    periodBMonth: now.getMonth() + 1,
    costCenterIds: [],
  });

  const costCenterIds = useMemo(
    () => selectedCostCenters.map((costCenter) => Number(costCenter.id)),
    [selectedCostCenters]
  );

  const requestParams = {
    period_a_year: appliedFilters.periodAYear,
    period_a_month: appliedFilters.periodAMonth,
    period_b_year: appliedFilters.periodBYear,
    period_b_month: appliedFilters.periodBMonth,
    ...(appliedFilters.costCenterIds.length
      ? { cost_center_ids: appliedFilters.costCenterIds }
      : {}),
  };

  // ---- Comparison query ----
  const { data, isFetching, isError, error } = useQuery<ComparisonResponse>({
    queryKey: [
      'humanResources',
      organizationId,
      'payrollComparison',
      appliedFilters.periodAYear,
      appliedFilters.periodAMonth,
      appliedFilters.periodBYear,
      appliedFilters.periodBMonth,
      appliedFilters.costCenterIds.join(','),
    ],
    queryFn: () => payrollPeriodsApi.comparison(requestParams),
    staleTime: 60_000,
  });

  const handleFilter = () => {
    setAppliedFilters({ periodAYear, periodAMonth, periodBYear, periodBMonth, costCenterIds });
  };

  // ---- Excel export (server-built workbook) ----
  const handleExcelExport = async () => {
    setIsExportingExcel(true);
    try {
      const file = await payrollPeriodsApi.comparisonExcel(requestParams);
      // Web saves it as "Payroll Comparison.xlsx" whatever the server suggests.
      await shareDownloadedFile({ ...file, filename: null }, 'Payroll Comparison.xlsx');
    } catch (err) {
      setNotice(getErrorMessage(err, tc.errors.exportFailed));
    } finally {
      setIsExportingExcel(false);
    }
  };

  const yearOptions = reportYearOptions(now);
  const periodALabel =
    data?.period_a?.summary?.period ||
    `${monthNames[appliedFilters.periodAMonth - 1]} ${appliedFilters.periodAYear}`;
  const periodBLabel =
    data?.period_b?.summary?.period ||
    `${monthNames[appliedFilters.periodBMonth - 1]} ${appliedFilters.periodBYear}`;
  const comparison = data?.comparison;

  const metrics: { label: string; metric?: ComparisonMetric }[] = comparison
    ? [
        { label: tc.totalEmployerCost, metric: comparison.total_employer_cost },
        { label: tc.basicSalary, metric: comparison.basic_salary },
        { label: tc.grossSalary, metric: comparison.gross_salary },
        { label: tc.netSalary, metric: comparison.net_salary },
        {
          label: tc.employerContributionsTotal,
          metric: comparison.employer_contributions_total,
        },
        { label: tc.totalEmployees, metric: comparison.total_employees },
      ]
    : [];

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={reportStyles.content} keyboardShouldPersistTaps="handled">
        <ReportHeader
          title={tc.title}
          lines={[tc.vs.replace('{a}', periodALabel).replace('{b}', periodBLabel)]}
          onClose={onClose}
        />

        {/* ---- Filters ---- */}
        <ReportPeriodSelects
          yearLabel={tc.periodAYear}
          monthLabel={tc.periodAMonth}
          year={periodAYear}
          month={periodAMonth}
          yearOptions={yearOptions}
          onYearChange={setPeriodAYear}
          onMonthChange={setPeriodAMonth}
        />
        <ReportPeriodSelects
          yearLabel={tc.periodBYear}
          monthLabel={tc.periodBMonth}
          year={periodBYear}
          month={periodBMonth}
          yearOptions={yearOptions}
          onYearChange={setPeriodBYear}
          onMonthChange={setPeriodBMonth}
        />
        <CostCenterMultiSelect
          label={tc.costCenters}
          value={selectedCostCenters}
          onChange={setSelectedCostCenters}
        />
        <View style={reportStyles.actions}>
          <Button mode="contained" onPress={handleFilter}>
            {tc.compare}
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
          <HelperText type="error">{(error as Error)?.message || tc.errors.loadFailed}</HelperText>
        ) : null}
        {!isFetching && !data && !isError ? (
          <Text style={{ color: palette.info }}>{tc.noData}</Text>
        ) : null}

        {comparison ? (
          <>
            <View style={[reportStyles.card, { borderColor: palette.divider }]}>
              <Text style={[styles.groupTitle, { color: palette.textPrimary }]}>{tc.metric}</Text>
              {metrics.map(({ label, metric }) =>
                metric ? (
                  <ComparisonRow
                    key={label}
                    label={label}
                    metric={metric}
                    periodALabel={periodALabel}
                    periodBLabel={periodBLabel}
                  />
                ) : null
              )}
            </View>
            <GroupTable
              title={tc.allowances}
              rows={comparison.allowances}
              periodALabel={periodALabel}
              periodBLabel={periodBLabel}
            />
            <GroupTable
              title={tc.deductions}
              rows={comparison.deductions}
              periodALabel={periodALabel}
              periodBLabel={periodBLabel}
            />
            <GroupTable
              title={tc.employerContributions}
              rows={comparison.employer_contributions}
              periodALabel={periodALabel}
              periodBLabel={periodBLabel}
            />
          </>
        ) : null}
      </ScrollView>

      {onClose ? (
        <View style={[reportStyles.footer, { borderColor: palette.divider }]}>
          <Button mode="outlined" onPress={onClose}>
            {t.common.close}
          </Button>
        </View>
      ) : null}

      {/* Mobile: web swaps the on-screen tables for an inline PDF viewer; the phone opens the
          same document full screen and closing it returns to the tables. */}
      {comparison && !showOnScreen && authOrganization ? (
        <DocumentViewer
          title={tc.title}
          fileName={`Payroll Comparison ${periodALabel} vs ${periodBLabel}`}
          html={payrollComparisonHtml({
            data: data!,
            periodALabel,
            periodBLabel,
            selectedCostCenters: selectedCostCenters.filter((cc) =>
              appliedFilters.costCenterIds.includes(Number(cc.id))
            ),
            organization: authOrganization.organization,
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

export default PayrollComparisonDashboard;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  groupTitle: { fontFamily: fonts.semiBold, fontSize: 16, marginBottom: 4 },
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, gap: 4 },
  rowLabel: { fontFamily: fonts.semiBold },
  values: { flexDirection: 'row', gap: 12 },
  value: { flex: 1 },
  diffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  diffChip: { alignSelf: 'flex-end' },
  diffNone: { textAlign: 'right' },
});
