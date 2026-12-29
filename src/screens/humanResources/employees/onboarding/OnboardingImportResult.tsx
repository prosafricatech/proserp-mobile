import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import type { EmployeesImportResult } from '../../../../api/modules/humanResources/employees/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const r = dictionary.hr.employees.onboarding.results;

// The import summary panel of web EmployeeOnboardingDialog: counts, skipped rows with their
// errors, and the "imported successfully" line.
export default function OnboardingImportResult({ result }: { result: EmployeesImportResult }) {
  const { palette } = useAppTheme();
  const errors = result.errors ?? [];
  const imported = result.imported ?? 0;
  const updated = result.updated ?? 0;
  const skipped = result.skipped ?? 0;
  const hasErrors = errors.length > 0;

  const stat = (label: string, value: number, color: string) => (
    <View style={styles.stat}>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles.panel, { borderColor: palette.divider }]}>
      <View
        style={[styles.summary, { borderColor: hasErrors ? palette.warning : palette.success }]}
      >
        <View style={styles.row}>
          <Icon
            source={hasErrors ? 'alert-circle-outline' : 'check-circle-outline'}
            size={20}
            color={hasErrors ? palette.warning : palette.success}
          />
          <Text style={{ color: palette.primary }}>{r.summary}</Text>
        </View>
        <View style={styles.stats}>
          {stat(r.imported, imported, palette.success)}
          {updated > 0 ? stat(r.updated, updated, palette.info) : null}
          {stat(r.skipped, skipped, palette.warning)}
          {stat(r.errors, errors.length, palette.error)}
          {stat(r.totalProcessed, imported + updated + skipped, palette.textPrimary)}
        </View>
        {result.message ? (
          <Text style={{ color: palette.textSecondary }}>{result.message}</Text>
        ) : null}
      </View>

      {hasErrors ? (
        <View style={styles.gap}>
          <View style={styles.row}>
            <Icon source="alert-circle-outline" size={18} color={palette.warning} />
            <Text style={[styles.bold, { color: palette.textSecondary }]}>
              {(errors.length > 1 ? r.skippedRowsMany : r.skippedRowsOne).replace(
                '{count}',
                String(errors.length)
              )}
            </Text>
          </View>
          <View style={[styles.table, { borderColor: palette.warning }]}>
            <View style={[styles.tableRow, { borderColor: palette.divider }]}>
              <Text style={[styles.rowNo, styles.bold, { color: palette.textSecondary }]}>
                {r.rowNo}
              </Text>
              <Text style={[styles.flex, styles.bold, { color: palette.textSecondary }]}>
                {r.errorDescription}
              </Text>
            </View>
            {errors.map((item, index) => (
              <View key={`${item.row}-${index}`} style={styles.tableRow}>
                <Text style={[styles.rowNo, { color: palette.warning }]}>{item.row}.</Text>
                <View style={styles.flex}>
                  <Text style={{ color: palette.textPrimary }}>{item.error || item.message}</Text>
                  {item.rowData ? (
                    <Text style={[styles.mono, { color: palette.textSecondary }]}>
                      {r.rowData}: {JSON.stringify(item.rowData)}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
          <View style={[styles.tip, { borderColor: palette.info }]}>
            <Text style={{ color: palette.textSecondary }}>
              💡 <Text style={styles.bold}>{r.tipLabel}:</Text> {r.tip}
            </Text>
          </View>
        </View>
      ) : null}

      {!hasErrors && (imported > 0 || updated > 0) ? (
        <View style={[styles.summary, { borderColor: palette.success }]}>
          <Text style={{ color: palette.textPrimary }}>
            ✅{' '}
            {[
              imported > 0 &&
                (imported > 1 ? r.importedMany : r.importedOne).replace(
                  '{count}',
                  String(imported)
                ),
              updated > 0 &&
                (updated > 1 ? r.updatedMany : r.updatedOne).replace('{count}', String(updated)),
            ]
              .filter(Boolean)
              .join(', ')}{' '}
            {r.successfully}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 12 },
  summary: { borderLeftWidth: 4, borderRadius: 8, padding: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  stat: { minWidth: 70 },
  caption: { fontSize: 12 },
  statValue: { fontFamily: fonts.bold, fontSize: 18 },
  gap: { gap: 8 },
  bold: { fontFamily: fonts.semiBold },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', gap: 8, padding: 10, borderBottomWidth: 0 },
  rowNo: { width: 70 },
  flex: { flex: 1 },
  mono: {
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 11,
    marginTop: 4,
  },
  tip: { borderLeftWidth: 4, borderRadius: 8, padding: 10 },
});
