// Controls shared by the two payroll report dashboards (PayrollComparisonDashboard and
// PayrollSalaryComponentsDashboard): year/month selects, web FileExportGrid buttons and the
// header row with the optional close button.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.hr.payrollPeriods;

const MONTH_KEYS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export const reportMonthNames = MONTH_KEYS.map(
  (key) => (t.common.months as Record<string, string>)[key]
);

// Web: the current year and the five before it.
export const reportYearOptions = (now: Date) =>
  Array.from({ length: 6 }, (_, index) => now.getFullYear() - index).map((year) => ({
    value: String(year),
    label: String(year),
  }));

export const reportMonthOptions = reportMonthNames.map((name, index) => ({
  value: String(index + 1),
  label: name,
}));

export const reportMoney = (value?: number | string | null) =>
  Number(value ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const reportCount = (value?: number | string | null) =>
  Number(value ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

// Two selects side by side (web Grid xs=6).
export function ReportPeriodSelects({
  yearLabel,
  monthLabel,
  year,
  month,
  yearOptions,
  onYearChange,
  onMonthChange,
}: {
  yearLabel: string;
  monthLabel: string;
  year: number;
  month: number;
  yearOptions: { value: string; label: string }[];
  onYearChange: (year: number) => void;
  onMonthChange: (month: number) => void;
}) {
  return (
    <View style={styles.pair}>
      <View style={styles.flex}>
        <SelectInput
          label={yearLabel}
          options={yearOptions}
          value={String(year)}
          onChange={(option) => onYearChange(Number(option.value))}
        />
      </View>
      <View style={styles.flex}>
        <SelectInput
          label={monthLabel}
          options={reportMonthOptions}
          value={String(month)}
          onChange={(option) => onMonthChange(Number(option.value))}
        />
      </View>
    </View>
  );
}

// Web FileExportGrid (exportExcel + exportPdf): an Excel download and a PDF toggle.
export function ReportExportButtons({
  exportingExcel,
  onExcel,
  onPdf,
}: {
  exportingExcel: boolean;
  onExcel: () => void;
  onPdf: () => void;
}) {
  return (
    <>
      <IconButton
        icon="microsoft-excel"
        mode="outlined"
        loading={exportingExcel}
        disabled={exportingExcel}
        accessibilityLabel={dictionary.tooltips.exportExcel}
        onPress={onExcel}
      />
      <IconButton
        icon="file-pdf-box"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.togglePdfPreview}
        onPress={onPdf}
      />
    </>
  );
}

export function ReportHeader({
  title,
  lines,
  onClose,
}: {
  title: string;
  lines: string[];
  onClose?: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
        {lines.map((line, index) => (
          <Text
            key={index}
            variant="bodySmall"
            style={[styles.center, { color: palette.textSecondary }]}
          >
            {line}
          </Text>
        ))}
      </View>
      {onClose ? (
        <IconButton
          icon="close"
          accessibilityLabel={dictionary.tooltips.close}
          onPress={onClose}
          style={styles.close}
        />
      ) : null}
    </View>
  );
}

export const reportStyles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 8 },
  cellName: { flex: 1 },
  cellAmount: { flex: 1, textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 15, textAlign: 'center' },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start' },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  center: { textAlign: 'center' },
  close: { margin: 0 },
});
