// Port of live-repo payrollPeriods/SalarySheetDialog.tsx: the on-screen salary sheet with
// Detailed / Merged / Hidden views per group, Department / Cost Center grouping, Excel export
// and the PDF view (SalarySheetPDF → salarySheetHtml).
import React, { Fragment, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Modal,
  Portal,
  SegmentedButtons,
  Snackbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { useOpenEmployeeProfile } from '../employees/useOpenEmployeeProfile';
import {
  calculateTotalAmtByType,
  fmt,
  getDesignation,
  getEmployeeName,
  getEmployeeNumber,
  getUniqueTypes,
  groupLines,
  groupSalaryRows,
  sumComputedTotals,
  sumEmployeeLines,
  type GroupByOption,
  type GroupView,
  type SalarySheetExport,
  type SalarySheetRow,
  type SheetLine,
  type SheetTotals,
} from './salarySheetData';
import { salarySheetHtml, salarySheetPrintSize } from './salarySheetHtml';

export type { SalarySheetRow } from './salarySheetData';

const t = dictionary.hr.payrollPeriods;
const ts = t.salarySheet;

type SalarySheetDialogProps = {
  open: boolean;
  onClose: () => void;
  periodLabel: string;
  rows: SalarySheetRow[];
  isLoading?: boolean;
  selectedPayrollPeriod?: PayrollPeriod | null;
};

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

// Web shows full labels in the phone Autocomplete; the segmented control uses the short ones.
const GROUP_VIEW_OPTIONS: { value: GroupView; label: string }[] = [
  { value: 'detailed', label: ts.groupView.detailed },
  { value: 'merged', label: ts.groupView.merged },
  { value: 'hidden', label: ts.groupView.hidden },
];
const GROUP_BY_OPTIONS: { value: GroupByOption; label: string }[] = [
  { value: 'none', label: ts.groupBy.oneTable },
  { value: 'department', label: ts.groupBy.department },
  { value: 'cost_center', label: ts.groupBy.costCenter },
];

// Column widths for the horizontally scrolling table.
const W = { sn: 44, name: 170, designation: 130, amount: 116 };

type Column = {
  width: number;
  header: string;
  right?: boolean;
};

type CellProps = {
  width: number;
  children?: React.ReactNode;
  right?: boolean;
  bold?: boolean;
  center?: boolean;
};

// One bordered table cell; plain strings are wrapped in a Text.
function Cell({ width, children, right, bold, center }: CellProps) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.cell, { borderColor: palette.divider, width }]}>
      {typeof children === 'string' ? (
        <Text
          style={[
            styles.cellText,
            { color: palette.textPrimary },
            right && styles.right,
            center && styles.center,
            bold && styles.bold,
          ]}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

function GroupViewToggle<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.toggle}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <SegmentedButtons
        density="small"
        value={value}
        onValueChange={(next) => onChange(next as T)}
        buttons={options.map((option) => ({
          value: option.value,
          label: option.label,
          accessibilityLabel: `${label}: ${option.label}`,
        }))}
      />
    </View>
  );
}

const SalarySheetDialog = ({
  open,
  onClose,
  periodLabel,
  rows,
  isLoading = false,
  selectedPayrollPeriod,
}: SalarySheetDialogProps) => {
  const { palette } = useAppTheme();
  const openEmployeeProfile = useOpenEmployeeProfile();
  const { authOrganization, authUser } = useAuth();
  const [showOnScreen, setShowOnScreen] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [groupBy, setGroupBy] = useState<GroupByOption>('none');
  const [allowancesView, setAllowancesView] = useState<GroupView>('detailed');
  const [deductionsView, setDeductionsView] = useState<GroupView>('detailed');
  const [contributionsView, setContributionsView] = useState<GroupView>('detailed');

  const organization = authOrganization?.organization;
  const userName = authUser?.user?.name || 'ProsERP';

  // monthName isn't a backend field — derived from `month` rather than trusted as-is.
  const periodMonth = selectedPayrollPeriod?.month;
  const monthName =
    periodMonth && periodMonth >= 1 && periodMonth <= 12
      ? (t.common.months as Record<string, string>)[MONTH_KEYS[periodMonth - 1]]
      : selectedPayrollPeriod?.monthName || '';
  const selectedPeriod = selectedPayrollPeriod?.year
    ? `${selectedPayrollPeriod.year} - ${monthName}`
    : '';

  // ---- Flatten every payslip line, tagged with its employee ----
  const tag = (lines: any[] | undefined, run: SalarySheetRow['run']): SheetLine[] =>
    lines?.map((line) => ({ ...line, employee_contract_id: run.employee?.id })) || [];
  let employeeDeductions = rows.flatMap((itm) => tag(itm.run?.deductions, itm.run));
  let employeeAllowance = rows.flatMap((itm) => tag(itm.run?.allowances, itm.run));
  let employeecontributions = rows.flatMap((itm) => tag(itm.run?.employer_contributions, itm.run));

  // PAYE (category 'tax') has its own column, so it is not a per-type deduction column.
  let uniqueDeductions = getUniqueTypes(employeeDeductions).filter(
    (type) => type.category !== 'tax'
  );
  let uniqueAllowances = getUniqueTypes(employeeAllowance);
  let uniqueContributions = getUniqueTypes(employeecontributions);

  // Merged relabels every line to one shared label; Hidden drops the group's breakdown.
  if (allowancesView === 'hidden') {
    employeeAllowance = [];
    uniqueAllowances = [];
  } else if (allowancesView === 'merged') {
    employeeAllowance = employeeAllowance.map((itm) => ({ ...itm, label: ts.labels.allowances }));
    uniqueAllowances = employeeAllowance.length
      ? [{ label: ts.labels.allowances, allowance_type_id: null }]
      : [];
  }
  if (deductionsView === 'hidden') {
    employeeDeductions = [];
    uniqueDeductions = [];
  } else if (deductionsView === 'merged') {
    employeeDeductions = employeeDeductions
      .filter((itm) => itm.category !== 'tax')
      .map((itm) => ({ ...itm, label: ts.labels.deductions }));
    uniqueDeductions = employeeDeductions.length
      ? [{ label: ts.labels.deductions, deduction_type_id: null, category: 'voluntary' }]
      : [];
  }
  if (contributionsView === 'hidden') {
    employeecontributions = [];
    uniqueContributions = [];
  } else if (contributionsView === 'merged') {
    // The id is nulled too: contribution totals match by id alone.
    employeecontributions = employeecontributions.map((itm) => ({
      ...itm,
      label: ts.labels.contributions,
      employer_contribution_type_id: null,
    }));
    uniqueContributions = employeecontributions.length
      ? [{ label: ts.labels.contributions, employer_contribution_type_id: null }]
      : [];
  }

  // All three Detailed → widest sheet → the PDF bumps up to A3.
  const allDetailed =
    allowancesView === 'detailed' &&
    deductionsView === 'detailed' &&
    contributionsView === 'detailed';
  const hasAllowances = uniqueAllowances.length > 0;
  const hasDeductions = uniqueDeductions.length > 0;
  const hasContributions = uniqueContributions.length > 0;

  const totals = sumComputedTotals(rows);
  const groupedRows = groupSalaryRows(rows, groupBy, ts.labels.unassigned);

  const downloadFileName = `Salary-Sheet-${periodLabel}`;
  const exportedData: SalarySheetExport = {
    organization,
    periodLabel,
    rows: rows.map((entry) => ({ run: entry.run, computed: entry.computed })),
    allowanceTypes: employeeAllowance,
    deductionTypes: employeeDeductions,
    contributionTypes: employeecontributions,
    groupBy,
    selectedPeriod,
    userName,
    allDetailed,
  };

  // ---- Excel export ----
  // Web posts to /api/exports/excel/payrolls; mobile builds the same workbook on the device.
  // exceljs is large: load the exporter only when it is needed.
  const buildExcel = async () => {
    const { exportPayrollExcel } = await import('../../../lib/excel/exporters/payroll');
    return exportPayrollExcel(exportedData);
  };

  const handleExcelExport = async () => {
    try {
      setIsExporting(true);
      await shareExcel(await buildExcel(), `${downloadFileName}.xlsx`);
    } catch (e) {
      // WEB-QUIRK kept: a failed export is only logged; web shows no message.
      console.log('error exporting excel: ', e);
    } finally {
      setIsExporting(false);
    }
  };

  // ---- Table columns ----
  // Dialog column set: S/N, Employee, Designation | Basic, [allowances], Gross, Taxable,
  // [deductions], PAYE, Total Deductions, Net | [contributions], Total Empr. Cost.
  const columns: Column[] = [
    { width: W.sn, header: '' },
    { width: W.name, header: '' },
    { width: W.designation, header: '' },
    { width: W.amount, header: '', right: true },
    ...uniqueAllowances.map((type) => ({
      width: W.amount,
      header: type?.label || ts.labels.allowance,
      right: true,
    })),
    { width: W.amount, header: '', right: true },
    { width: W.amount, header: '', right: true },
    ...uniqueDeductions.map((type) => ({
      width: W.amount,
      header: type?.label || ts.labels.deduction,
      right: true,
    })),
    { width: W.amount, header: '', right: true },
    { width: W.amount, header: '', right: true },
    { width: W.amount, header: '', right: true },
    ...uniqueContributions.map((type) => ({
      width: W.amount,
      header: type?.label || ts.labels.contribution,
      right: true,
    })),
    { width: W.amount, header: ts.columns.totalEmployerCost, right: true },
  ];
  const span = (from: number, count: number) =>
    columns.slice(from, from + count).reduce((sum, column) => sum + column.width, 0);
  const tableWidth = span(0, columns.length);

  // Sub-header captions in web order (row 2).
  const subHeaders: { label: string; count: number }[] = [
    { label: ts.columns.serialNumber, count: 1 },
    { label: ts.columns.employeeName, count: 1 },
    { label: ts.columns.designation, count: 1 },
    { label: ts.columns.basic, count: 1 },
    ...(hasAllowances ? [{ label: ts.columns.allowances, count: uniqueAllowances.length }] : []),
    { label: ts.columns.gross, count: 1 },
    { label: ts.columns.taxableSalary, count: 1 },
    ...(hasDeductions ? [{ label: ts.columns.deductions, count: uniqueDeductions.length }] : []),
    { label: ts.columns.paye, count: 1 },
    { label: ts.columns.totalDeductions, count: 1 },
    { label: ts.columns.netPayable, count: 1 },
    hasContributions
      ? { label: ts.columns.employerContributions, count: uniqueContributions.length + 1 }
      : { label: '', count: 1 },
  ];
  const subHeaderOffsets = subHeaders.map((_, index) =>
    subHeaders.slice(0, index).reduce((sum, header) => sum + header.count, 0)
  );

  const totalsRow = (
    label: string,
    figures: SheetTotals,
    lines: { allowances: SheetLine[]; deductions: SheetLine[]; contributions: SheetLine[] },
    key: string
  ) => {
    const byType = (type: SheetLine, id: any, kind: 'allowance' | 'deduction' | 'contribution') =>
      fmt(
        calculateTotalAmtByType(
          type,
          id,
          kind,
          lines.allowances,
          lines.deductions,
          lines.contributions
        )
      );
    const values = [
      fmt(figures.basicSalary),
      ...uniqueAllowances.map((type) => byType(type, type.allowance_type_id, 'allowance')),
      fmt(figures.grossSalary),
      fmt(figures.taxableSalary),
      ...uniqueDeductions.map((type) => byType(type, type.deduction_type_id, 'deduction')),
      fmt(figures.paye),
      fmt(figures.totalDeductions),
      fmt(figures.netSalary),
      ...uniqueContributions.map((type) =>
        byType(type, type.employer_contribution_type_id, 'contribution')
      ),
      fmt(figures.totalEmployerCost),
    ];
    return (
      <View key={key} style={[styles.row, styles.totalsRow, { borderColor: palette.divider }]}>
        <Cell width={span(0, 3)} bold center>
          {label}
        </Cell>
        {values.map((value, index) => (
          <Cell key={`${key}-${index}`} width={columns[3 + index].width} right bold>
            {value}
          </Cell>
        ))}
      </View>
    );
  };

  const renderTable = () => (
    <ScrollView horizontal>
      <View style={{ width: tableWidth }}>
        {/* Row 1: RECRUITMENT | EMPLOYEE | EMPLOYER */}
        <View style={styles.row}>
          <Cell width={span(0, 3)} bold center>
            {ts.columns.recruitment}
          </Cell>
          <Cell width={span(3, 6 + uniqueAllowances.length + uniqueDeductions.length)} bold center>
            {ts.columns.employee}
          </Cell>
          <Cell
            width={span(9 + uniqueAllowances.length + uniqueDeductions.length, columns.length)}
            bold
            center
          >
            {ts.columns.employer}
          </Cell>
        </View>
        {/* Row 2: group captions */}
        <View style={styles.row}>
          {subHeaders.map((header, index) => (
            <Cell key={`sub-${index}`} width={span(subHeaderOffsets[index], header.count)} center>
              {header.label}
            </Cell>
          ))}
        </View>
        {/* Row 3: per-type column names */}
        <View style={styles.row}>
          {columns.map((column, index) => (
            <Cell key={`head-${index}`} width={column.width}>
              {column.header}
            </Cell>
          ))}
        </View>

        {groupedRows.map((group, groupIdx) => (
          <Fragment key={`group-${group.label || 'all'}-${groupIdx}`}>
            {groupBy !== 'none' ? (
              <>
                <View style={styles.groupSpacer} />
                <View style={[styles.row, { backgroundColor: palette.background }]}>
                  <Cell width={tableWidth} bold>
                    {`${group.label} (${(group.rows.length === 1
                      ? ts.labels.employeeCountOne
                      : ts.labels.employeeCountMany
                    ).replace('{count}', String(group.rows.length))})`}
                  </Cell>
                </View>
              </>
            ) : null}

            {group.rows.map((entry, index) => {
              const { run, computed } = entry;
              const employeeNumber = getEmployeeNumber(run);
              const prorationTip = computed.proration
                ? ts.messages.proratedTooltip
                    .replace('{activeDays}', String(computed.proration.active_days))
                    .replace('{totalDays}', String(computed.proration.total_days))
                    .replace('{amount}', fmt(computed.fullBasicSalary ?? computed.basicSalary))
                : '';
              const values = [
                ...uniqueAllowances.map((type) =>
                  fmt(sumEmployeeLines(employeeAllowance, run, type))
                ),
                fmt(computed.grossSalary),
                fmt(computed.taxableIncome),
                ...uniqueDeductions.map((type) =>
                  fmt(sumEmployeeLines(employeeDeductions, run, type))
                ),
                fmt(computed.paye),
                fmt(computed.totalDeductions),
                fmt(computed.netSalary),
                ...uniqueContributions.map((type) =>
                  fmt(sumEmployeeLines(employeecontributions, run, type, true))
                ),
                fmt(computed.totalEmployerCost),
              ];
              return (
                <View
                  key={`salary-row-${run.id || index}-${index}`}
                  style={[
                    styles.row,
                    { backgroundColor: index % 2 === 0 ? palette.paper : palette.background },
                  ]}
                >
                  <Cell width={W.sn}>{String(index + 1)}</Cell>
                  <Cell width={W.name}>
                    <Text
                      style={[styles.cellText, { color: palette.primary }]}
                      accessibilityRole="link"
                      onPress={() => openEmployeeProfile(run.employee?.id, onClose)}
                    >
                      {getEmployeeName(run)}
                    </Text>
                    {employeeNumber ? (
                      <Text style={[styles.small, { color: palette.textSecondary }]}>
                        {`(${employeeNumber})`}
                      </Text>
                    ) : null}
                  </Cell>
                  <Cell width={W.designation}>
                    <Text style={[styles.cellText, { color: palette.textSecondary }]}>
                      {getDesignation(run)}
                    </Text>
                  </Cell>
                  <Cell width={W.amount}>
                    {computed.proration ? (
                      // Web tooltip → tap shows the full configured amount.
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={prorationTip}
                        onPress={() => setNotice(prorationTip)}
                      >
                        <Text style={[styles.cellText, styles.right, { color: palette.warning }]}>
                          {`${fmt(computed.basicSalary)} *`}
                        </Text>
                      </Pressable>
                    ) : (
                      <Text style={[styles.cellText, styles.right, { color: palette.textPrimary }]}>
                        {fmt(computed.basicSalary)}
                      </Text>
                    )}
                  </Cell>
                  {values.map((value, valueIdx) => (
                    <Cell
                      key={`value-${run.id || index}-${valueIdx}`}
                      width={columns[4 + valueIdx].width}
                      right
                    >
                      {value}
                    </Cell>
                  ))}
                </View>
              );
            })}

            {groupBy !== 'none'
              ? totalsRow(
                  `${ts.labels.subtotal} — ${group.label}`,
                  sumComputedTotals(group.rows),
                  groupLines(
                    group.rows,
                    employeeAllowance,
                    employeeDeductions,
                    employeecontributions
                  ),
                  `subtotal-${groupIdx}`
                )
              : null}
          </Fragment>
        ))}

        {totalsRow(
          ts.columns.totals,
          totals,
          {
            allowances: employeeAllowance,
            deductions: employeeDeductions,
            contributions: employeecontributions,
          },
          'totals'
        )}
      </View>
    </ScrollView>
  );

  if (!open) return null;

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={ts.labels.salarySheet} />
            <Appbar.Action
              icon="microsoft-excel"
              accessibilityLabel={dictionary.processApproval.form.documents.excel}
              disabled={isExporting || isLoading}
              onPress={() => void handleExcelExport()}
            />
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={dictionary.processApproval.form.documents.pdf}
              disabled={isLoading}
              onPress={() => setShowOnScreen((prev) => !prev)}
            />
            <Appbar.Action icon="close" accessibilityLabel={t.common.close} onPress={onClose} />
          </Appbar.Header>

          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.heading}>
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                {organization?.name || ts.labels.company}
              </Text>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {`${ts.labels.salaryPayroll} - ${periodLabel}`}
              </Text>
              {selectedPeriod ? (
                <Text style={{ color: palette.textPrimary }}>{selectedPeriod}</Text>
              ) : null}
            </View>

            <GroupViewToggle
              label={ts.labels.allowances}
              options={GROUP_VIEW_OPTIONS}
              value={allowancesView}
              onChange={setAllowancesView}
            />
            <GroupViewToggle
              label={ts.labels.deductions}
              options={GROUP_VIEW_OPTIONS}
              value={deductionsView}
              onChange={setDeductionsView}
            />
            <GroupViewToggle
              label={ts.labels.contributions}
              options={GROUP_VIEW_OPTIONS}
              value={contributionsView}
              onChange={setContributionsView}
            />
            <GroupViewToggle
              label={ts.labels.groupBy}
              options={GROUP_BY_OPTIONS}
              value={groupBy}
              onChange={setGroupBy}
            />

            {isLoading ? (
              <View style={styles.loading}>
                <ActivityIndicator />
                <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                  {ts.messages.generating}
                </Text>
              </View>
            ) : rows.length === 0 ? (
              <View style={[styles.info, { borderColor: palette.info }]}>
                <Text style={{ color: palette.textPrimary }}>{ts.messages.noEmployees}</Text>
              </View>
            ) : (
              renderTable()
            )}

            {rows.some((entry) => entry.computed.proration) ? (
              <Text variant="bodySmall" style={{ color: palette.warning }}>
                {ts.messages.proratedNote}
              </Text>
            ) : null}
          </ScrollView>
        </SafeAreaView>

        {isExporting ? (
          <View style={[styles.busy, { backgroundColor: palette.background }]}>
            <ActivityIndicator />
          </View>
        ) : null}
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={5000}>
          {notice}
        </Snackbar>
      </Modal>

      {/* Mobile: web swaps the dialog body for the PDF preview; here the PDF opens in the
          shared document viewer on top, and closing it returns to the on-screen sheet. */}
      {!showOnScreen && organization ? (
        <DocumentViewer
          title={ts.labels.salarySheet}
          fileName={downloadFileName}
          html={salarySheetHtml({ ...exportedData, organization })}
          printSize={salarySheetPrintSize(allDetailed)}
          excel={buildExcel}
          onDismiss={() => setShowOnScreen(true)}
        />
      ) : null}
    </Portal>
  );
};

export default SalarySheetDialog;

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  heading: { gap: 2 },
  title: { fontFamily: fonts.semiBold, fontSize: 18 },
  toggle: { gap: 4 },
  loading: { alignItems: 'center', gap: 12, paddingVertical: 48 },
  info: { borderWidth: 1, borderRadius: 8, padding: 12 },
  row: { flexDirection: 'row' },
  totalsRow: { borderTopWidth: 2 },
  groupSpacer: { height: 16 },
  cell: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 6, paddingVertical: 6 },
  cellText: { fontSize: 12 },
  small: { fontSize: 10 },
  right: { textAlign: 'right' },
  center: { textAlign: 'center' },
  bold: { fontFamily: fonts.bold },
  busy: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
    opacity: 0.6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
