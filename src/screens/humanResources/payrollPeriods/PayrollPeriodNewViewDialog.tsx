// Port of live-repo payrollPeriods/PayrollPeriodNewViewDialog.tsx. Web shows a wide MUI table
// in a dialog (full screen below md) with a Print button opening the PDF + Excel export.
// Mobile: full-screen modal with a horizontally scrollable table; Print opens DocumentViewer.
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Appbar, Button, Modal, Portal, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { useOpenEmployeeProfile } from '../employees/useOpenEmployeeProfile';
import { A3_LANDSCAPE, payrollPeriodHtml } from './payrollPeriodHtml';
import {
  buildPeriodEmployees,
  computePeriodTotals,
  employeeComputedTotals,
  findTypeAmount,
  MONTH_KEYS_0,
  totalByType,
  type PeriodEmployee,
  type PeriodRun,
  type PeriodViewData,
} from './payrollPeriodView';

const t = dictionary.hr.payrollPeriods;
const pv = t.periodView;
const docs = dictionary.processApproval.form.documents;

export type PayrollPeriodNewViewDialogProp = PeriodViewData & {
  open?: boolean;
  onClose?: () => void;
};

// Column widths of the scrollable table (web lets the table size itself).
const W = { costCenter: 150, sn: 44, employee: 170, designation: 130, amount: 110 };

function fmt(value: number) {
  if (!value) return '0.00';
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const getEmployeeName = (employee: PeriodEmployee) =>
  employee ? `${employee.first_name || ''} ${employee.last_name || ''}`.trim() : '';

// Mobile: optional chaining where web would throw on a payslip without a contract.
const getDesignation = (run: PeriodRun, employee: PeriodEmployee) =>
  run.payslips[employee.slipIndex]?.contract?.designation?.title || '-';

export default function PayrollPeriodNewViewDialog({
  open = false,
  onClose,
  period,
  runs,
  hasTypes,
  employeeTypes,
  uniqueTypes,
  isLoading,
}: PayrollPeriodNewViewDialogProp) {
  const { palette } = useAppTheme();
  const openEmployeeProfile = useOpenEmployeeProfile();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  const [openPdfDialog, setOpenPdfDialog] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Mobile: web reads runs?.[0].cost_center, which throws on an empty run list.
  const costCenterName = runs?.[0]?.cost_center?.name;
  // WEB-QUIRK kept: `period?.month || 1 - 1` is just the month, so the zero-based key lookup
  // shows the following month (and "undefined" for December).
  const monthIdx = period?.month || 1 - 1;
  const monthKey = MONTH_KEYS_0[monthIdx];
  const periodLabel = `${
    (t.common.months as Record<string, string>)[monthKey] ?? monthKey
  } ${period?.year} - ${costCenterName || pv.companyWideRun}`;
  // English label kept for downloaded file names (as on web).
  const fileLabel = `${
    monthKey ? monthKey.charAt(0).toUpperCase() + monthKey.slice(1) : monthKey
  } ${period?.year} - ${costCenterName || 'Company-wide Run'}`;

  const hasAllowances = hasTypes?.hasAllowances;
  const hasDeductions = hasTypes?.hasDeductions;
  const hasContributions = hasTypes?.hasContributions;
  const allowanceTypes = employeeTypes?.employeeAllowances ?? [];
  const deductionTypes = employeeTypes?.employeeDeductions ?? [];
  const contributionTypes = employeeTypes?.employeecontributions ?? [];
  const uniqueDeductions = uniqueTypes?.unique_deductions_types ?? [];
  const uniqueAllowances = uniqueTypes?.unique_allowances_types ?? [];
  const uniqueContributions = uniqueTypes?.unique_contributions_types ?? [];
  // Web skips deduction columns whose type id is null (but still counts them in colSpans).
  const shownDeductions = uniqueDeductions.filter((type: any) => type.deduction_type_id !== null);
  const lists = { allowanceTypes, deductionTypes, contributionTypes };

  const payrollTotals = useMemo(() => computePeriodTotals(runs ?? []), [runs]);

  const exportedData = {
    organization,
    period,
    runs,
    hasTypes,
    employeeTypes,
    uniqueTypes,
    isLoading,
  };
  const downloadFileName = `Payroll-period-${fileLabel}`;

  // ---- Excel export (web: POST /api/exports/excel/payrollPeriod → blob download) ----
  const handleExcelExport = async () => {
    try {
      setIsExporting(true);
      // exceljs is large: load the exporter only when it is needed.
      const { exportPayrollPeriodExcel } =
        await import('../../../lib/excel/exporters/payrollPeriod');
      const buffer = await exportPayrollPeriodExcel(exportedData);
      await shareExcel(buffer, `${downloadFileName}.xlsx`);
    } catch (error) {
      // Web only logs the failure.
      console.log('error exporting excel: ', error);
    } finally {
      setIsExporting(false);
    }
  };

  const pdfHtml = useMemo(
    () =>
      openPdfDialog && organization
        ? payrollPeriodHtml(organization, { period, runs, hasTypes, employeeTypes, uniqueTypes })
        : null,
    [openPdfDialog, organization, period, runs, hasTypes, employeeTypes, uniqueTypes]
  );

  // ---- Table cell helpers ----
  const border = { borderColor: palette.divider };
  const cell = (
    key: string,
    width: number,
    content: React.ReactNode,
    options: { right?: boolean; center?: boolean; bold?: boolean; weight?: string } = {}
  ) => (
    <View key={key} style={[styles.cell, border, { width }]}>
      {typeof content === 'string' || typeof content === 'number' ? (
        <Text
          style={[
            { color: palette.textPrimary },
            options.right && styles.right,
            options.center && styles.center,
            options.bold && styles.bold,
            options.weight === 'medium' && styles.medium,
          ]}
        >
          {content}
        </Text>
      ) : (
        content
      )}
    </View>
  );
  const amountCell = (key: string, value: number, bold = false) =>
    cell(key, W.amount, fmt(value), { right: true, bold });

  // ---- Header rows ----
  // WEB-QUIRK kept: the group / sub-header spans do not line up with the column row (EMPLOYEE
  // omits PAYE, the sub-header has no PAYE cell, and null-id deductions are counted).
  const groupRow = (
    <View style={styles.row}>
      {cell('g-blank', W.costCenter, '', { bold: true })}
      {cell('g-rec', W.sn + W.employee + W.designation, pv.recruitment, {
        center: true,
        bold: true,
      })}
      {cell(
        'g-emp',
        W.amount *
          (3 +
            (hasAllowances ? uniqueAllowances.length : 0) +
            (hasDeductions ? uniqueDeductions.length : 0)),
        pv.employee,
        { center: true, bold: true }
      )}
      {cell(
        'g-empr',
        W.amount * (1 + (hasContributions ? uniqueContributions.length : 0)),
        pv.employer,
        { center: true, bold: true }
      )}
    </View>
  );

  const subHeaderRow = (
    <View style={styles.row}>
      {cell('s-cc', W.costCenter, pv.costCenter, { weight: 'medium' })}
      {cell('s-sn', W.sn, pv.sn, { weight: 'medium' })}
      {cell('s-emp', W.employee, pv.employeeCol, { weight: 'medium' })}
      {cell('s-des', W.designation, pv.designation, { weight: 'medium' })}
      {cell('s-basic', W.amount, pv.basic, { right: true, weight: 'medium' })}
      {hasAllowances
        ? cell('s-all', W.amount * uniqueAllowances.length, pv.allowances, {
            center: true,
            weight: 'medium',
          })
        : null}
      {cell('s-gross', W.amount, pv.gross, { right: true, weight: 'medium' })}
      {hasDeductions
        ? cell('s-ded', W.amount * uniqueDeductions.length, pv.deductions, {
            center: true,
            weight: 'medium',
          })
        : null}
      {cell('s-net', W.amount, pv.netPayable, { right: true, weight: 'medium' })}
      {hasContributions
        ? cell('s-con', W.amount * (uniqueContributions.length + 1), pv.employerContributions, {
            center: true,
            weight: 'medium',
          })
        : cell('s-con', W.amount, '')}
    </View>
  );

  const columnRow = (
    <View style={styles.row}>
      {cell('c-1', W.costCenter, '')}
      {cell('c-2', W.sn, '')}
      {cell('c-3', W.employee, '')}
      {cell('c-4', W.designation, '')}
      {cell('c-5', W.amount, '')}
      {uniqueAllowances.map((type: any, idx: number) =>
        cell(
          `c-all-${type.allowance_type_id || type.label}-${idx}`,
          W.amount,
          type.label || pv.allowance
        )
      )}
      {cell('c-gross', W.amount, '')}
      {shownDeductions.map((type: any, idx: number) =>
        cell(
          `c-ded-${type.deduction_type_id || type.label}-${idx}`,
          W.amount,
          type.label || pv.deduction
        )
      )}
      {cell('c-paye', W.amount, pv.paye)}
      {cell('c-net', W.amount, '')}
      {uniqueContributions.map((type: any, idx: number) =>
        cell(
          `c-con-${type.employer_contribution_type_id || type.label}-${idx}`,
          W.amount,
          type.label || pv.contribution
        )
      )}
      {cell('c-total', W.amount, pv.totalEmprCost)}
    </View>
  );

  // ---- Body rows (one group per run / cost center) ----
  const bodyRows = (runs ?? []).flatMap((run, index) => {
    const background = index % 2 === 0 ? palette.paper : palette.background;
    return buildPeriodEmployees(run).map((entry, empIndex) => {
      const contractId = run.payslips[entry.slipIndex]?.contract?.id;
      const computed = employeeComputedTotals(entry);
      const rowKey = `${entry.id || index}-${empIndex}`;
      return (
        <View key={`salary-row-${rowKey}`} style={[styles.row, { backgroundColor: background }]}>
          {/* Mobile: web row-spans the cost center over the group; here only the first row shows it. */}
          {cell('cc', W.costCenter, empIndex === 0 ? run.cost_center?.name || '-' : '')}
          {cell('sn', W.sn, String(empIndex + 1))}
          {cell(
            'name',
            W.employee,
            <View>
              <Text
                style={{ color: palette.primary }}
                accessibilityRole="link"
                onPress={() => openEmployeeProfile(entry?.id, onClose)}
              >
                {getEmployeeName(entry)}
              </Text>
              <Text style={[styles.empNumber, { color: palette.textSecondary }]}>
                {entry.employee_number ? `(${entry.employee_number})` : ''}
              </Text>
            </View>
          )}
          {cell('designation', W.designation, getDesignation(run, entry))}
          {amountCell('basic', entry.basic_salary)}
          {uniqueAllowances.map((type: any, typeIdx: number) =>
            amountCell(
              `all-${type.id || type.name}-${typeIdx}`,
              findTypeAmount(allowanceTypes, contractId, type, 'allowance_type_id')
            )
          )}
          {amountCell('gross', computed.grossSalary)}
          {shownDeductions.map((type: any, typeIdx: number) =>
            amountCell(
              `ded-${type.id || type.name}-${typeIdx}`,
              findTypeAmount(deductionTypes, contractId, type, 'deduction_type_id')
            )
          )}
          {amountCell('paye', entry.paye ?? 0)}
          {amountCell('net', computed.netPay)}
          {/* WEB-QUIRK kept: contribution cells look the amount up in the deductions list. */}
          {uniqueContributions.map((type: any, typeIdx: number) =>
            amountCell(
              `con-${type.id || type.name}-${typeIdx}`,
              findTypeAmount(deductionTypes, contractId, type, 'employer_contribution_type_id')
            )
          )}
          {amountCell('cost', computed.totalEmpCost)}
        </View>
      );
    });
  });

  const totalsRow = (
    <View style={[styles.row, styles.totalsRow, border]}>
      {cell('t-label', W.costCenter + W.sn + W.employee + W.designation, pv.totals, {
        center: true,
        bold: true,
      })}
      {amountCell('t-basic', payrollTotals.totalBasicSalary, true)}
      {uniqueAllowances.map((type: any) =>
        amountCell(
          `t-all-${type.allowance_type_id}`,
          totalByType(lists, type, type.allowance_type_id, 'allowance') ?? 0,
          true
        )
      )}
      {amountCell('t-gross', payrollTotals.totalGross, true)}
      {shownDeductions.map((type: any) =>
        amountCell(
          `t-ded-${type.deduction_type_id}`,
          totalByType(lists, type, type.deduction_type_id, 'deduction') ?? 0,
          true
        )
      )}
      {amountCell('t-paye', payrollTotals.totalPaye, true)}
      {amountCell('t-net', payrollTotals.totalNetPay, true)}
      {uniqueContributions.map((type: any) =>
        amountCell(
          `t-con-${type.employer_contribution_type_id}`,
          totalByType(lists, type, type.employer_contribution_type_id, 'contribution') ?? 0,
          true
        )
      )}
      {amountCell('t-cost', payrollTotals.totalEmpCost, true)}
    </View>
  );

  return (
    <>
      <Portal>
        <Modal
          visible={open}
          onDismiss={onClose}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.paper }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.Content
                title={organization?.name || pv.company}
                subtitle={`${pv.salaryPayroll} - ${periodLabel}`}
              />
            </Appbar.Header>

            {isLoading ? (
              <View style={styles.loading}>
                <ActivityIndicator />
                <Text style={{ color: palette.textSecondary }}>{pv.generatingPreview}</Text>
              </View>
            ) : (
              <ScrollView style={styles.flex}>
                <ScrollView horizontal>
                  <View style={styles.table}>
                    {groupRow}
                    {subHeaderRow}
                    {columnRow}
                    {bodyRows}
                    {totalsRow}
                  </View>
                </ScrollView>
              </ScrollView>
            )}

            <View style={[styles.footer, { borderColor: palette.divider }]}>
              <Button
                mode="outlined"
                onPress={() => setOpenPdfDialog(true)}
                disabled={runs?.length === 0 || isLoading}
              >
                {pv.print}
              </Button>
              <Button onPress={onClose}>{t.common.close}</Button>
            </View>
          </SafeAreaView>
        </Modal>
      </Portal>

      {/* PDF dialog: web PDFContent + an Excel button */}
      {openPdfDialog ? (
        <DocumentViewer
          title={pv.salaryPayroll}
          fileName={`Salary-Sheet-${fileLabel}`}
          html={pdfHtml}
          printSize={A3_LANDSCAPE}
          onDismiss={() => setOpenPdfDialog(false)}
          toolbar={
            <View style={[styles.toolbar, { borderColor: palette.divider }]}>
              <Button
                mode="contained"
                icon="microsoft-excel"
                buttonColor={palette.success}
                loading={isExporting}
                disabled={isExporting || runs?.length === 0 || isLoading}
                onPress={() => void handleExcelExport()}
              >
                {docs.excel}
              </Button>
            </View>
          }
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  table: { padding: 12 },
  row: { flexDirection: 'row' },
  cell: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 6, paddingVertical: 6 },
  totalsRow: { borderTopWidth: 2 },
  right: { textAlign: 'right' },
  center: { textAlign: 'center' },
  bold: { fontFamily: fonts.bold },
  medium: { fontFamily: fonts.semiBold },
  empNumber: { fontSize: 10 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
  toolbar: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderBottomWidth: 1 },
});
