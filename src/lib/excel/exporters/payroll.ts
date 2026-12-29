// Port of live-repo src/lib/excel/exporters/payroll.tsx (ExportPayrollToExcel, the salary sheet).
// Web runs it inside the /api/exports/excel/payrolls Next route; mobile runs the same exceljs code
// on the device and shares the file.
// WEB-QUIRK kept: the workbook's labels are English-only on web (no dictionary), so they are here.
import type Exceljs from 'exceljs';
import { readableDate } from '../../../screens/dashboard/format';
import {
  calculateTotalAmtByType,
  getDesignation,
  getUniqueTypes,
  groupLines,
  groupSalaryRows,
  sumComputedTotals,
  sumEmployeeLines,
  type SalarySheetExport,
  type SalarySheetRow,
  type SheetLine,
} from '../../../screens/humanResources/payrollPeriods/salarySheetData';
import { applyCellStyle, CELL_STYLES, getAlternatingRowFill } from '../styles';
import { createWorkbook } from '../workBook';

const NUM_FMT = '#,##0.00';

// live-repo src/lib/excel/uitls.ts getExcelColumnName.
function getExcelColumnName(index: number): string {
  let column = '';
  while (index > 0) {
    const remainder = (index - 1) % 26;
    column = String.fromCharCode(65 + remainder) + column;
    index = Math.floor((index - 1) / 26);
  }
  return column;
}

// live-repo src/lib/excel/uitls.ts cellDisplayLength / autosizeColumns.
function cellDisplayLength(cell: Exceljs.Cell): number {
  const value = cell.value as any;
  if (value === null || value === undefined) return 0;
  if (value instanceof Date) return value.toLocaleDateString().length;
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map((run: any) => run.text).join('').length;
    if ('result' in value) return String(value.result ?? '').length;
    if ('text' in value) return String(value.text ?? '').length;
    return String(value).length;
  }
  if (typeof value === 'number' && cell.numFmt) {
    return value.toLocaleString(undefined, { maximumFractionDigits: 2 }).length;
  }
  return String(value).length;
}

function autosizeColumns(ws: Exceljs.Worksheet, minWidth = 8, maxWidth = 40, padding = 2) {
  const widths: number[] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      if (cell.isMerged) return;
      const length = cellDisplayLength(cell);
      if (length > (widths[colNumber] || 0)) widths[colNumber] = length;
    });
  });
  widths.forEach((width, colNumber) => {
    if (!colNumber) return;
    ws.getColumn(colNumber).width = Math.min(maxWidth, Math.max(minWidth, width + padding));
  });
}

function fmtTypeLabel(type: any, fallback: string): string {
  const name = type.label || type.name || fallback;
  const raw = Number(type.default_value ?? 0);
  if (!Number.isFinite(raw) || raw <= 0) return name;
  const isPercentage = String(type.computation_method || '').startsWith('percentage');
  const valueText = isPercentage
    ? `${raw.toLocaleString(undefined, { maximumFractionDigits: 2 })}%`
    : raw.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${name} (${valueText})`;
}

const employeeNameOrUnknown = (run: SalarySheetRow['run']) => {
  if (!run.employee) return 'Unknown Employee';
  const employee = run.employee as any;
  if (employee.name) return employee.name as string;
  const fullName = [run.employee.first_name, employee.middle_name, run.employee.last_name]
    .filter(Boolean)
    .join(' ');
  return fullName || 'Unknown Employee';
};

export async function exportPayrollExcel(exportedData: SalarySheetExport): Promise<ArrayBuffer> {
  try {
    const {
      organization,
      periodLabel,
      rows = [],
      allowanceTypes = [],
      deductionTypes = [],
      contributionTypes = [],
      groupBy = 'none',
      selectedPeriod,
      userName = 'ProsERP',
    } = exportedData;

    const processedAllowanceTypes = getUniqueTypes(allowanceTypes);
    // PAYE (category 'tax') gets its own column; other null-typed deductions stay.
    const processedDeductionTypes = getUniqueTypes(deductionTypes).filter(
      (type) => type.category !== 'tax'
    );
    const processedContributionTypes = getUniqueTypes(contributionTypes);

    const totals = sumComputedTotals(rows);
    // WEB-QUIRK kept: the exporter's "Unassigned" group label is English-only on web.
    const groupedRows = groupSalaryRows(rows, groupBy, 'Unassigned');

    const grossByEmployer = totals.totalEmployerCost;
    const netEmployeePayment = totals.netSalary;
    const payrollTaxesBenefits = totals.paye + totals.totalEmployerContributions;
    const pctOf = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

    // ---- Column layout ----
    const n = processedAllowanceTypes.length;
    const m = processedDeductionTypes.length;
    const q = processedContributionTypes.length;
    const COL_SN = 1;
    const COL_EMP_NO = 2;
    const COL_NAME = 3;
    const COL_DESIGNATION = 4;
    const COL_BASIC = 5;
    const COL_GROSS = 6 + n;
    const COL_TAXABLE = 7 + n;
    const COL_PAYE = 8 + n;
    const COL_TOTAL_DED = 9 + n + m;
    const COL_NET = 10 + n + m;
    const COL_TOTAL_CONTRIB = 11 + n + m + q;
    const COL_EMPLOYER_COST = 12 + n + m + q;
    const TOTAL_COLS = COL_EMPLOYER_COST;
    const col = getExcelColumnName;

    // ---- Workbook ----
    const wb = createWorkbook();
    const ws = wb.addWorksheet('Salary Sheet');
    ws.pageSetup.printTitlesRow = '3:4';
    ws.pageSetup.orientation = 'landscape';
    ws.pageSetup.paperSize = 9; // A4
    ws.pageSetup.fitToPage = true;
    ws.pageSetup.fitToWidth = 1;
    ws.pageSetup.fitToHeight = 0;

    // ---- Row 1: organisation name ----
    ws.mergeCells(`A1:${col(TOTAL_COLS)}1`);
    const titleCell = ws.getCell('A1');
    titleCell.value = organization?.name || '';
    titleCell.font = { bold: true, size: 14 };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 25;

    // ---- Row 2: period label ----
    ws.mergeCells(`A2:${col(TOTAL_COLS)}2`);
    const subtitleCell = ws.getCell('A2');
    subtitleCell.value = selectedPeriod
      ? `SALARY PAYROLL — ${periodLabel} - (${selectedPeriod})`
      : `SALARY PAYROLL — ${periodLabel}`;
    subtitleCell.font = { bold: true, size: 11 };
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 20;

    // ---- Row 3: group headers ----
    const applyGroupHeader = (start: number, end: number, label: string) => {
      ws.mergeCells(`${col(start)}3:${col(end)}3`);
      const cell = ws.getCell(`${col(start)}3`);
      cell.value = label;
      applyCellStyle(cell, CELL_STYLES.tableHeader);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    };
    applyGroupHeader(COL_SN, COL_DESIGNATION, 'RECRUITMENT');
    applyGroupHeader(COL_BASIC, COL_NET, 'EMPLOYEE');
    applyGroupHeader(COL_NET + 1, COL_EMPLOYER_COST, 'EMPLOYER');
    ws.getRow(3).height = 18;

    // ---- Row 4: column headers ----
    const setHdr = (c: number, label: string) => {
      const cell = ws.getCell(`${col(c)}4`);
      cell.value = label;
      applyCellStyle(cell, CELL_STYLES.tableHeader);
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    };
    setHdr(COL_SN, 'S/N');
    setHdr(COL_EMP_NO, 'Employee No.');
    setHdr(COL_NAME, 'Name');
    setHdr(COL_DESIGNATION, 'Designation');
    setHdr(COL_BASIC, 'Basic Salary');
    processedAllowanceTypes.forEach((t, i) => setHdr(6 + i, t.label || t.name || 'Allowance'));
    setHdr(COL_GROSS, 'Gross');
    setHdr(COL_TAXABLE, 'Taxable Salary');
    setHdr(COL_PAYE, 'PAYE');
    processedDeductionTypes.forEach((t, i) => setHdr(9 + n + i, fmtTypeLabel(t, 'Deduction')));
    setHdr(COL_TOTAL_DED, 'Total Ded.');
    setHdr(COL_NET, 'Net Payable');
    processedContributionTypes.forEach((t, i) =>
      setHdr(11 + n + m + i, t.label || t.name || 'Contribution')
    );
    setHdr(COL_TOTAL_CONTRIB, 'Total Empr. Contrib.');
    setHdr(COL_EMPLOYER_COST, 'Employer Cost');
    ws.getRow(4).height = 18;

    // ---- Per-type figures shared by subtotal and totals rows ----
    const writeTypeTotals = (
      setNum: (c: number, value: number) => void,
      lines: { allowances: SheetLine[]; deductions: SheetLine[]; contributions: SheetLine[] },
      t: typeof totals
    ) => {
      const total = (type: SheetLine, id: any, kind: 'allowance' | 'deduction' | 'contribution') =>
        calculateTotalAmtByType(
          type,
          id,
          kind,
          lines.allowances,
          lines.deductions,
          lines.contributions
        );
      setNum(COL_BASIC, t.basicSalary);
      processedAllowanceTypes.forEach((type, i) =>
        setNum(6 + i, total(type, type.allowance_type_id, 'allowance'))
      );
      setNum(COL_GROSS, t.grossSalary);
      setNum(COL_TAXABLE, t.taxableSalary);
      setNum(COL_PAYE, t.paye);
      processedDeductionTypes.forEach((type, i) =>
        setNum(9 + n + i, total(type, type.deduction_type_id, 'deduction'))
      );
      setNum(COL_TOTAL_DED, t.totalDeductions);
      setNum(COL_NET, t.netSalary);
      processedContributionTypes.forEach((type, i) =>
        setNum(11 + n + m + i, total(type, type.employer_contribution_type_id, 'contribution'))
      );
      setNum(COL_TOTAL_CONTRIB, t.totalEmployerContributions);
      setNum(COL_EMPLOYER_COST, t.totalEmployerCost);
    };

    const totalRowSetters = (ROW: number) => ({
      setTxt: (c: number, value: string) => {
        const cell = ws.getCell(`${col(c)}${ROW}`);
        cell.value = value;
        applyCellStyle(cell, CELL_STYLES.totalRowText);
      },
      setNum: (c: number, value: number) => {
        const cell = ws.getCell(`${col(c)}${ROW}`);
        cell.value = value;
        cell.numFmt = NUM_FMT;
        applyCellStyle(cell, CELL_STYLES.totalRowNumeric);
      },
    });

    // ---- Data rows ----
    let currentRow = 5;
    const writeDataRow = (entry: SalarySheetRow, snIndex: number, ROW: number) => {
      const fill = getAlternatingRowFill(snIndex);
      const setTxt = (c: number, value: string) => {
        const cell = ws.getCell(`${col(c)}${ROW}`);
        cell.value = value;
        applyCellStyle(cell, { ...CELL_STYLES.dataRowText, fill });
      };
      const setNum = (c: number, value: number) => {
        const cell = ws.getCell(`${col(c)}${ROW}`);
        cell.value = value;
        cell.numFmt = NUM_FMT;
        applyCellStyle(cell, { ...CELL_STYLES.dataRowNumeric, fill });
      };
      const { run, computed } = entry;
      setTxt(COL_SN, String(snIndex + 1));
      setTxt(COL_EMP_NO, (run.employee as any)?.employee_number || '-');
      setTxt(COL_NAME, employeeNameOrUnknown(run) || '-');
      setTxt(COL_DESIGNATION, getDesignation(run));
      setNum(COL_BASIC, computed.basicSalary);
      if (computed.proration) {
        ws.getCell(`${col(COL_BASIC)}${ROW}`).font = { color: { argb: 'FFB45309' }, bold: true };
      }
      processedAllowanceTypes.forEach((type, i) =>
        setNum(6 + i, sumEmployeeLines(allowanceTypes, run, type))
      );
      setNum(COL_GROSS, computed.grossSalary);
      setNum(COL_TAXABLE, computed.taxableIncome);
      setNum(COL_PAYE, computed.paye);
      processedDeductionTypes.forEach((type, i) =>
        setNum(9 + n + i, sumEmployeeLines(deductionTypes, run, type))
      );
      setNum(COL_TOTAL_DED, computed.totalDeductions);
      setNum(COL_NET, computed.netSalary);
      processedContributionTypes.forEach((type, i) =>
        setNum(11 + n + m + i, sumEmployeeLines(contributionTypes, run, type, true))
      );
      setNum(COL_TOTAL_CONTRIB, computed.totalEmployerContributions);
      setNum(COL_EMPLOYER_COST, computed.totalEmployerCost);
      ws.getRow(ROW).height = 16;
    };

    groupedRows.forEach((group) => {
      if (groupBy !== 'none') {
        // Blank spacer row, then the group header (web writes both).
        ws.mergeCells(`${col(COL_SN)}${currentRow}:${col(TOTAL_COLS)}${currentRow}`);
        ws.getCell(`${col(COL_SN)}${currentRow}`).alignment = {
          horizontal: 'left',
          vertical: 'middle',
        };
        ws.getRow(currentRow).height = 18;
        currentRow++;

        ws.mergeCells(`${col(COL_SN)}${currentRow}:${col(TOTAL_COLS)}${currentRow}`);
        const headerCell = ws.getCell(`${col(COL_SN)}${currentRow}`);
        headerCell.value = `${group.label} (${group.rows.length} employee${group.rows.length === 1 ? '' : 's'})`;
        applyCellStyle(headerCell, CELL_STYLES.tableHeader);
        headerCell.alignment = { horizontal: 'left', vertical: 'middle' };
        ws.getRow(currentRow).height = 18;
        currentRow++;
      }
      group.rows.forEach((entry, snIndex) => {
        writeDataRow(entry, snIndex, currentRow);
        currentRow++;
      });
      if (groupBy !== 'none') {
        ws.mergeCells(`${col(COL_SN)}${currentRow}:${col(COL_DESIGNATION)}${currentRow}`);
        const { setTxt, setNum } = totalRowSetters(currentRow);
        setTxt(COL_SN, `Subtotal — ${group.label}`);
        writeTypeTotals(
          setNum,
          groupLines(group.rows, allowanceTypes, deductionTypes, contributionTypes),
          sumComputedTotals(group.rows)
        );
        ws.getRow(currentRow).height = 18;
        currentRow++;
      }
    });

    // ---- Totals row ----
    const TOTALS_ROW = currentRow;
    ws.mergeCells(`${col(COL_SN)}${TOTALS_ROW}:${col(COL_DESIGNATION)}${TOTALS_ROW}`);
    const totalSetters = totalRowSetters(TOTALS_ROW);
    totalSetters.setTxt(COL_SN, ' ');
    writeTypeTotals(
      totalSetters.setNum,
      { allowances: allowanceTypes, deductions: deductionTypes, contributions: contributionTypes },
      totals
    );
    ws.getRow(TOTALS_ROW).height = 20;

    // ---- Summary section ----
    let summaryRow = TOTALS_ROW + 2;
    const smBorder = { style: 'thin' as const, color: { argb: 'FFB8B8B8' } };
    const allSides = { top: smBorder, bottom: smBorder, left: smBorder, right: smBorder };
    const addSummaryRow = (label: string, amount: number, pct: number, bold: boolean) => {
      ws.mergeCells(`A${summaryRow}:C${summaryRow}`);
      const labelCell = ws.getCell(`A${summaryRow}`);
      const cellD = ws.getCell(`D${summaryRow}`);
      const cellE = ws.getCell(`E${summaryRow}`);
      const pctCell = ws.getCell(`F${summaryRow}`);
      labelCell.value = label;
      labelCell.font = bold ? { bold: true, size: 10 } : { italic: true, size: 10 };
      labelCell.alignment = { vertical: 'middle' };
      labelCell.border = allSides;
      const amountCell = bold ? cellE : cellD;
      const otherCell = bold ? cellD : cellE;
      otherCell.border = allSides;
      amountCell.value = amount;
      amountCell.numFmt = NUM_FMT;
      amountCell.font = bold ? { bold: true, size: 10 } : { italic: true, size: 10 };
      amountCell.alignment = { horizontal: 'right', vertical: 'middle' };
      amountCell.border = allSides;
      pctCell.value = pct;
      pctCell.numFmt = '0.00%';
      pctCell.font = { italic: true, size: 10 };
      pctCell.alignment = { horizontal: 'right', vertical: 'middle' };
      pctCell.border = allSides;
      ws.getRow(summaryRow).height = 18;
      summaryRow++;
    };
    addSummaryRow(
      'Gross Pay by Employer',
      grossByEmployer,
      pctOf(grossByEmployer, grossByEmployer) / 100,
      true
    );
    addSummaryRow(
      'Net Employee Payment',
      netEmployeePayment,
      pctOf(netEmployeePayment, grossByEmployer) / 100,
      true
    );
    addSummaryRow(
      'Payroll Taxes & Benefits',
      payrollTaxesBenefits,
      pctOf(payrollTaxesBenefits, grossByEmployer) / 100,
      true
    );
    addSummaryRow('  P.A.Y.E', totals.paye, pctOf(totals.paye, grossByEmployer) / 100, false);
    processedContributionTypes.forEach((type) => {
      const amount = calculateTotalAmtByType(
        type,
        type.employer_contribution_type_id,
        'contribution',
        allowanceTypes,
        deductionTypes,
        contributionTypes
      );
      addSummaryRow(
        `  ${type.label || type.name || 'Contribution'}`,
        amount,
        pctOf(amount, grossByEmployer) / 100,
        false
      );
    });

    // ---- Signatures ----
    const addSig = (label: string) => {
      ws.mergeCells(`A${summaryRow}:C${summaryRow}`);
      ws.mergeCells(`D${summaryRow}:F${summaryRow}`);
      const labelCell = ws.getCell(`A${summaryRow}`);
      const sigCell = ws.getCell(`D${summaryRow}`);
      labelCell.value = label;
      labelCell.font = { size: 10 };
      sigCell.value = 'Signature..................................';
      sigCell.font = { size: 10 };
      const borderBottom = { bottom: smBorder };
      labelCell.border = borderBottom;
      sigCell.border = borderBottom;
      ws.getRow(summaryRow).height = 22;
      summaryRow++;
    };
    if (rows.some((entry) => entry.computed.proration)) {
      ws.mergeCells(`A${summaryRow}:F${summaryRow}`);
      const footnoteCell = ws.getCell(`A${summaryRow}`);
      footnoteCell.value =
        "* Basic Salary (shown in orange) prorated — the employee's contract didn't cover the full payroll month.";
      footnoteCell.font = { italic: true, size: 8, color: { argb: 'FFB45309' } };
      footnoteCell.alignment = { horizontal: 'left', vertical: 'middle' };
      ws.getRow(summaryRow).height = 16;
      summaryRow++;
    }
    addSig(
      'Prepared by............................................................................'
    );
    addSig(
      'Verified by................................................................................'
    );
    ws.mergeCells(`A${summaryRow}:F${summaryRow}`);
    const printedByCell = ws.getCell(`A${summaryRow}`);
    printedByCell.value = `Printed By: ${userName}   |   Printed On: ${readableDate(undefined, true)}`;
    printedByCell.font = { italic: true, size: 9 };
    printedByCell.alignment = { horizontal: 'left', vertical: 'middle' };
    ws.getRow(summaryRow).height = 18;
    summaryRow++;
    addSig(
      'Approved by...............................................................................'
    );

    autosizeColumns(ws);
    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  } catch (error: any) {
    console.error('Error exporting payroll Excel:', error);
    throw new Error(error?.message || 'Excel export failed during workbook generation');
  }
}
