// Port of live-repo payrollPeriods/PayrollSalaryComponents/PayrollSalarySummaryReportOnScreen.tsx.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import type { GroupedSummaryItem, SalarySummaryResponse } from './salarySummaryTypes';

const t = dictionary.hr.payrollPeriods.salaryComponents;

const formatCurrency = (value: number | string | null | undefined) =>
  Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatNumber = (value: number | string | null | undefined) =>
  Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

function Tile({ label, value, large }: { label: string; value: string; large?: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.tile, { borderColor: palette.divider }]}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[large ? styles.tileLarge : styles.tileValue, { color: palette.textPrimary }]}>
        {value}
      </Text>
    </View>
  );
}

function SummaryTable({
  title,
  rows,
  mainColor,
  contrastText,
}: {
  title: string;
  rows: GroupedSummaryItem[];
  mainColor: string;
  contrastText: string;
}) {
  const { palette } = useAppTheme();
  const total = rows.reduce((sum, row) => sum + Number(row.total ?? 0), 0);
  return (
    <View style={[styles.box, { borderColor: palette.divider }]}>
      <Text style={[styles.boxTitle, { color: palette.textPrimary }]}>{title}</Text>
      <View style={[styles.tableRow, { backgroundColor: mainColor }]}>
        <Text style={[styles.name, styles.head, { color: contrastText }]}>{t.name}</Text>
        <Text style={[styles.amount, styles.head, { color: contrastText }]}>{t.value}</Text>
      </View>
      {rows.map((row) => (
        <View
          key={String(row.type_id ?? row.type_name ?? row.label)}
          style={[styles.tableRow, styles.bordered, { borderColor: palette.divider }]}
        >
          <Text style={[styles.name, { color: palette.textPrimary }]}>
            {row.type_name || row.label || row.name || '-'}
          </Text>
          <Text style={[styles.amount, { color: palette.textPrimary }]}>
            {formatCurrency(row.total)}
          </Text>
        </View>
      ))}
      <View style={[styles.tableRow, styles.bordered, { borderColor: palette.divider }]}>
        <Text style={[styles.name, styles.bold, { color: palette.textPrimary }]}>{t.total}</Text>
        <Text style={[styles.amount, styles.bold, { color: palette.textPrimary }]}>
          {formatCurrency(total)}
        </Text>
      </View>
    </View>
  );
}

export default function PayrollSalarySummaryReportOnScreen({
  data,
  mainColor,
  contrastText,
}: {
  data: SalarySummaryResponse;
  mainColor: string;
  contrastText: string;
}) {
  const { palette } = useAppTheme();
  const summary = data?.summary;
  const basicSalary = data?.salary_components?.basic_salary;
  const allowances = data?.salary_components?.allowances ?? [];
  const deductions = data?.deductions ?? [];
  const employerContributions = data?.employer_contributions ?? [];
  const netSalary = data?.net_salary;

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        <Tile label={t.period} value={summary?.period || '-'} />
        <Tile label={t.employees} value={formatNumber(summary?.total_employees)} />
        <Tile label={t.payrollRuns} value={formatNumber(summary?.total_payroll_runs)} />
        <Tile label={t.totalEmployerCost} value={formatCurrency(summary?.total_employer_cost)} />
      </View>
      <View style={styles.grid}>
        <Tile large label={t.basicSalary} value={formatCurrency(basicSalary?.total)} />
        <Tile
          large
          label={t.grossSalary}
          value={formatCurrency(data?.salary_components?.gross_salary)}
        />
        <Tile large label={t.netSalary} value={formatCurrency(netSalary?.total)} />
      </View>

      {allowances.length > 0 ? (
        <SummaryTable
          title={t.allowances}
          rows={allowances}
          mainColor={mainColor}
          contrastText={contrastText}
        />
      ) : null}
      {deductions.length > 0 ? (
        <SummaryTable
          title={t.deductions}
          rows={deductions}
          mainColor={mainColor}
          contrastText={contrastText}
        />
      ) : null}
      {employerContributions.length > 0 ? (
        <SummaryTable
          title={t.employerContributions}
          rows={employerContributions}
          mainColor={mainColor}
          contrastText={contrastText}
        />
      ) : null}

      {allowances.length === 0 && deductions.length === 0 && employerContributions.length === 0 ? (
        <Text style={{ color: palette.info }}>{t.noData}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: '45%', borderWidth: 1, borderRadius: 8, padding: 12 },
  tileValue: { fontFamily: fonts.semiBold, fontSize: 17 },
  tileLarge: { fontFamily: fonts.bold, fontSize: 19 },
  box: { borderWidth: 1, borderRadius: 8, padding: 12 },
  boxTitle: { fontFamily: fonts.semiBold, fontSize: 15, textAlign: 'center', marginBottom: 8 },
  tableRow: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 8, gap: 8 },
  bordered: { borderTopWidth: StyleSheet.hairlineWidth },
  head: { fontFamily: fonts.semiBold },
  name: { flex: 1 },
  amount: { flex: 1, textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
});
