import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Appbar, Button, Modal, Portal, SegmentedButtons, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import type {
  MyHrPayslipDetail,
  PayslipLine,
} from '../../../api/modules/humanResources/myHr/payslips/services';
import { useAuth } from '../../../auth/AuthProvider';
import { Loading } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { formatMoney, formatPayslipPeriod, getEmployeeName } from './payrollUtils';
import { payslipHtml, THERMAL_PAGE } from './payslipHtml';

const t = dictionary.myHr.payslips.dialog;
const tp = dictionary.myHr.payslips;

// The payslip with its totals worked out (web mapPayslipForDialog / processPayslips).
export type MappedPayslip = Omit<
  MyHrPayslipDetail,
  'allowances' | 'deductions' | 'employer_contributions'
> & {
  employee?: { name?: string; employee_number?: string } | null;
  employee_number?: string | null;
  allowances: PayslipLine[];
  deductions: PayslipLine[];
  employer_contributions: PayslipLine[];
  total_allowances: number;
  total_deductions: number;
  gross_salary: number;
  net_salary: number;
};

type Props = {
  // null while loading or when the backend returned nothing.
  payslip: MappedPayslip | null;
  isLoading: boolean;
  onDismiss: () => void;
};

function LinesTable({
  title,
  lines,
  payslip,
}: {
  title: string;
  lines: PayslipLine[];
  payslip: MappedPayslip;
}) {
  const { palette } = useAppTheme();
  if (!lines.length) return null;
  return (
    <View style={styles.block}>
      <Text style={[styles.tableTitle, { color: palette.textPrimary }]}>{title}</Text>
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableRow, { borderColor: palette.divider }]}>
          <Text style={[styles.cell, styles.headCell, { color: palette.textPrimary }]}>
            {t.label}
          </Text>
          <Text style={[styles.amountCell, styles.headCell, { color: palette.textPrimary }]}>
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
                    .replace('{active}', String(payslip.proration?.active_days))
                    .replace('{total}', String(payslip.proration?.total_days))}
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

// Port of live-repo payrollRuns/PayrollRunDialogs.tsx PayslipViewDialog. Web's PDF button
// swaps the dialog body for the PDF; mobile opens the shared document viewer instead.
export default function PayslipViewDialog({ payslip, isLoading, onDismiss }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const [thermalPrinter, setThermalPrinter] = useState(false);

  const employeeName = payslip ? getEmployeeName(payslip.employee) : t.employee;

  const figure = (label: string, value: string, color = palette.textPrimary) => (
    <View style={styles.figure}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.figureValue, { color }]}>{value}</Text>
    </View>
  );

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.payslipDetails} />
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={dictionary.processApproval.form.documents.pdf}
              disabled={!payslip || !organization}
              onPress={() => setShowPdf(true)}
            />
            <Appbar.Action icon="close" accessibilityLabel={t.close} onPress={onDismiss} />
          </Appbar.Header>

          {isLoading ? (
            <Loading />
          ) : (
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.heading}>
                <Text style={[styles.title, { color: palette.textPrimary }]}>
                  {t.payslipDetails}
                </Text>
                <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                  {employeeName}
                </Text>
                {payslip ? (
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {formatPayslipPeriod(payslip, tp.months)}
                  </Text>
                ) : null}
              </View>

              {payslip ? (
                <>
                  <View style={styles.figures}>
                    {figure(t.employee, employeeName)}
                    {figure(
                      t.employeeNumber,
                      payslip.employee?.employee_number || payslip.employee_number || t.notAvailable
                    )}
                    <View style={styles.figure}>
                      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                        {t.basicSalary}
                      </Text>
                      <Text style={[styles.figureValue, { color: palette.textPrimary }]}>
                        {formatMoney(payslip.full_basic_salary ?? payslip.basic_salary ?? 0)}
                      </Text>
                      {payslip.proration ? (
                        <Text variant="bodySmall" style={{ color: palette.warning }}>
                          {t.prorated
                            .replace('{active}', String(payslip.proration.active_days))
                            .replace('{total}', String(payslip.proration.total_days))
                            .replace('{amount}', formatMoney(payslip.basic_salary || 0))}
                        </Text>
                      ) : null}
                    </View>
                    {figure(t.grossSalary, formatMoney(payslip.gross_salary || 0))}
                    {figure(t.totalAllowances, formatMoney(payslip.total_allowances || 0))}
                    {figure(t.totalDeductions, formatMoney(payslip.total_deductions || 0))}
                    {figure(t.paye, formatMoney(payslip.paye || 0), palette.error)}
                    {figure(t.netPay, formatMoney(payslip.net_salary || 0), palette.success)}
                  </View>

                  <LinesTable title={t.allowances} lines={payslip.allowances} payslip={payslip} />
                  <LinesTable title={t.deductions} lines={payslip.deductions} payslip={payslip} />
                  <LinesTable
                    title={t.employerContributions}
                    lines={payslip.employer_contributions}
                    payslip={payslip}
                  />
                </>
              ) : (
                <View style={[styles.warning, { borderColor: palette.warning }]}>
                  <Text style={{ color: palette.textPrimary }}>{t.noPayslipData}</Text>
                </View>
              )}
            </ScrollView>
          )}

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss}>{t.close}</Button>
          </View>
        </SafeAreaView>

        {showPdf && payslip && organization ? (
          <DocumentViewer
            title={t.payslipDetails}
            fileName={`payslip_${thermalPrinter ? '80mm' : 'A4'}`}
            html={payslipHtml(payslip, organization, thermalPrinter)}
            printSize={thermalPrinter ? THERMAL_PAGE : undefined}
            onDismiss={() => setShowPdf(false)}
            toolbar={
              <SegmentedButtons
                style={styles.segment}
                value={thermalPrinter ? 'thermal' : 'a4'}
                onValueChange={(value) => setThermalPrinter(value === 'thermal')}
                buttons={[
                  { value: 'a4', label: tp.a4 },
                  { value: 'thermal', label: tp.thermal },
                ]}
              />
            }
          />
        ) : null}
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  heading: { alignItems: 'center', gap: 2 },
  title: { fontFamily: fonts.bold, fontSize: 18 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  figure: { width: '50%', paddingRight: 8 },
  figureValue: { fontFamily: fonts.bold, fontSize: 17 },
  block: { gap: 6 },
  tableTitle: { fontFamily: fonts.semiBold, textAlign: 'center' },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, padding: 8 },
  cell: { flex: 1 },
  headCell: { fontFamily: fonts.semiBold },
  amountCell: { minWidth: 110, alignItems: 'flex-end' },
  right: { textAlign: 'right' },
  struck: { textDecorationLine: 'line-through' },
  warning: { borderWidth: 1, borderRadius: 8, padding: 12 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
  segment: { margin: 12 },
});
