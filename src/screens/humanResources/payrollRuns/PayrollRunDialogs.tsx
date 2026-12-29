import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Appbar, Button, Modal, Portal, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PayrollPreviewLine } from '../../../api/modules/humanResources/payrollRuns/services';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { formatMoney } from '../payroll/payrollUtils';

// Port of live-repo humanResources/payrollRuns/PayrollRunDialogs.tsx. Its PayslipViewDialog
// (and PayslipPDF) already live in ../payroll/ and are reused by the run's payslips tab.
export { default as PayslipViewDialog } from '../payroll/PayslipViewDialog';

const t = dictionary.hr.payrollRuns.dialogs;

export type SimulationRow = {
  employee?: { name?: string };
  basic_salary?: number;
  full_basic_salary?: number | null;
  proration?: { active_days: number; total_days: number } | null;
  gross_salary?: number;
  paye?: number;
  total_allowances?: number;
  total_deductions?: number;
  net_salary?: number;
  allowances?: PayrollPreviewLine[];
  deductions?: PayrollPreviewLine[];
  employer_contributions?: PayrollPreviewLine[];
};

export type SimulationResult =
  (SimulationRow & { row?: SimulationRow; data?: { row?: SimulationRow } }) | null;

function LinesTable({
  title,
  lines,
  proration,
}: {
  title: string;
  lines: PayrollPreviewLine[];
  proration?: SimulationRow['proration'];
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.block}>
      <Text style={[styles.tableTitle, { color: palette.textPrimary }]}>{title}</Text>
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableRow, { borderColor: palette.divider }]}>
          <Text style={[styles.cell, styles.head, { color: palette.textPrimary }]}>{t.label}</Text>
          <Text style={[styles.amountCell, styles.head, { color: palette.textPrimary }]}>
            {t.amount}
          </Text>
        </View>
        {lines.map((item, index) => (
          <View key={index} style={[styles.tableRow, { borderColor: palette.divider }]}>
            <View style={styles.cell}>
              <Text style={{ color: palette.textPrimary }}>{item.label}</Text>
              {item.full_amount != null ? (
                <Text variant="bodySmall" style={{ color: palette.warning }}>
                  {t.proratedShort
                    .replace('{active}', String(proration?.active_days))
                    .replace('{total}', String(proration?.total_days))}
                </Text>
              ) : null}
            </View>
            <View style={styles.amountCell}>
              {item.full_amount != null ? (
                <Text variant="bodySmall" style={[styles.struck, { color: palette.textSecondary }]}>
                  {formatMoney(item.full_amount)}
                </Text>
              ) : null}
              <Text style={[styles.right, { color: palette.textPrimary }]}>
                {formatMoney(item.amount)}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

// Web SimulationDialog: one employee's simulated payslip for a draft run.
export function SimulationDialog({
  data,
  onClose,
}: {
  data: SimulationResult;
  onClose: () => void;
}) {
  const { palette } = useAppTheme();
  const simulationRow: SimulationRow | null | undefined = data?.row || data?.data?.row || data;

  const figure = (label: string, value: string, color = palette.textPrimary, note?: string) => (
    <View style={styles.figure} key={label}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.figureValue, { color }]}>{value}</Text>
      {note ? (
        <Text variant="bodySmall" style={{ color: palette.warning }}>
          {note}
        </Text>
      ) : null}
    </View>
  );

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.simulationTitle} />
            <Appbar.Action icon="close" accessibilityLabel={t.close} onPress={onClose} />
          </Appbar.Header>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              {t.simulatedPayslip.replace('{name}', simulationRow?.employee?.name || t.employee)}
            </Text>
            {simulationRow ? (
              <>
                <View style={styles.figures}>
                  {figure(
                    t.basicSalary,
                    formatMoney(
                      (simulationRow.full_basic_salary ?? simulationRow.basic_salary) as number
                    ),
                    palette.textPrimary,
                    simulationRow.proration
                      ? t.prorated
                          .replace('{active}', String(simulationRow.proration.active_days))
                          .replace('{total}', String(simulationRow.proration.total_days))
                          .replace('{amount}', formatMoney(simulationRow.basic_salary as number))
                      : undefined
                  )}
                  {figure(t.grossSalary, formatMoney(simulationRow.gross_salary as number))}
                  {figure(t.paye, formatMoney(simulationRow.paye || 0), palette.error)}
                  {figure(t.totalAllowances, formatMoney(simulationRow.total_allowances || 0))}
                  {figure(t.totalDeductions, formatMoney(simulationRow.total_deductions || 0))}
                  {figure(
                    t.totalEmployerContributions,
                    formatMoney(
                      // Mobile: guarded; web's reduce throws when employer_contributions is missing.
                      (simulationRow.employer_contributions ?? []).reduce(
                        (acc, curr) => acc + curr.amount,
                        0
                      ) || 0
                    )
                  )}
                  {figure(
                    t.netPay,
                    formatMoney(simulationRow.net_salary as number),
                    palette.success
                  )}
                </View>
                {(simulationRow.allowances?.length ?? 0) > 0 ? (
                  <LinesTable
                    title={t.allowances}
                    lines={simulationRow.allowances!}
                    proration={simulationRow.proration}
                  />
                ) : null}
                {(simulationRow.deductions?.length ?? 0) > 0 ? (
                  <LinesTable title={t.deductions} lines={simulationRow.deductions!} />
                ) : null}
                {(simulationRow.employer_contributions?.length ?? 0) > 0 ? (
                  <LinesTable
                    title={t.employerContributions}
                    lines={simulationRow.employer_contributions!}
                  />
                ) : null}
              </>
            ) : (
              <View style={[styles.warning, { borderColor: palette.warning }]}>
                <Text style={{ color: palette.textPrimary }}>{t.noSimulationData}</Text>
              </View>
            )}
          </ScrollView>
          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onClose}>{t.close}</Button>
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  subtitle: { textAlign: 'center' },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  figure: { width: '50%', paddingRight: 8 },
  figureValue: { fontFamily: fonts.bold, fontSize: 17 },
  block: { gap: 6 },
  tableTitle: { fontFamily: fonts.semiBold, textAlign: 'center' },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, padding: 8 },
  cell: { flex: 1 },
  head: { fontFamily: fonts.semiBold },
  amountCell: { minWidth: 110, alignItems: 'flex-end' },
  right: { textAlign: 'right' },
  struck: { textDecorationLine: 'line-through' },
  warning: { borderWidth: 1, borderRadius: 8, padding: 12 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
