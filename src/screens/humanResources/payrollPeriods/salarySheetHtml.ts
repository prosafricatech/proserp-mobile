// Port of live-repo payrollPeriods/SalarySheetPDF.tsx. Web renders a @react-pdf document;
// mobile writes the same sheet as HTML for the WebView preview and expo-print.
import type { Organization } from '../../../auth/types';
import { dictionary } from '../../../i18n';
import { readableDate } from '../../dashboard/format';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../components/documents/letterhead';
import {
  calculateTotalAmtByType,
  fmt,
  getDesignation,
  getEmployeeName,
  getEmployeeNumber,
  getUniqueTypes,
  groupLines,
  groupSalaryRows,
  percentOf,
  sumComputedTotals,
  sumEmployeeLines,
  type SalarySheetExport,
  type SheetLine,
  type SheetTotals,
} from './salarySheetData';

const t = dictionary.hr.payrollPeriods.salarySheet;

// Landscape page sizes in points: A3 when every group is Detailed (widest sheet), else A4.
export const salarySheetPrintSize = (allDetailed: boolean) =>
  allDetailed ? { width: 1191, height: 842 } : { width: 842, height: 595 };

export function salarySheetHtml({
  organization,
  periodLabel,
  rows,
  allowanceTypes,
  deductionTypes,
  contributionTypes,
  groupBy = 'none',
  selectedPeriod,
  userName = 'ProsERP',
  allDetailed = false,
}: SalarySheetExport & { organization: Organization }) {
  const { main: mainColor, contrast: contrastText } = documentColors(organization);
  // Web SalarySheetPDF's own light colour fallback differs from the shared one.
  const lightColor = organization.settings?.light_color || '#d9dfef';
  const borderColor = '#000000';
  const subHeaderBg = '#EFEFEF';

  const uniqueDeductions = getUniqueTypes(deductionTypes).filter((type) => type.category !== 'tax');
  const uniqueAllowances = getUniqueTypes(allowanceTypes);
  const uniqueContributions = getUniqueTypes(contributionTypes);
  const hasAllowances = uniqueAllowances.length > 0;
  const hasDeductions = uniqueDeductions.length > 0;
  const hasContributions = uniqueContributions.length > 0;

  const totals = sumComputedTotals(rows);
  const groupedRows = groupSalaryRows(rows, groupBy, t.labels.unassigned);

  const grossByEmployer = totals.totalEmployerCost;
  const netEmployeePayment = totals.netSalary;
  const payrollTaxesAndBenefits = totals.paye + totals.totalEmployerContributions;

  // Column count: S/N, Employee, Designation | Basic, [allowances], Gross, Taxable, PAYE,
  // [deductions], Total Ded., Net | [contributions], Total Empr. Cont., Total Empr. Cost.
  const employeeCols = 6 + uniqueAllowances.length + uniqueDeductions.length;
  const employerCols = 2 + uniqueContributions.length;
  const totalCols = 3 + employeeCols + employerCols;

  const cell = (content: string, style = '', attrs = '') =>
    `<td ${attrs} style="border:0.5px solid ${borderColor};padding:3px;${style}">${content}</td>`;
  const num = (value: number, style = '') => cell(esc(fmt(value)), `text-align:right;${style}`);

  // ---- Row 1: RECRUITMENT | EMPLOYEE | EMPLOYER ----
  const groupHead = (label: string, span: number, bg: string) =>
    cell(
      esc(label),
      `text-align:center;font-weight:bold;font-size:7px;background:${bg};color:${mainColor}`,
      `colspan="${span}"`
    );
  const row1 = `<tr>${groupHead(t.columns.recruitment, 3, '#FFFFFF')}${groupHead(t.columns.employee, employeeCols, lightColor)}${groupHead(t.columns.employer, employerCols, '#FFFFFF')}</tr>`;

  // ---- Row 2: sub-group captions ----
  const sub = (label: string, span = 1) =>
    cell(
      esc(label),
      `text-align:center;font-weight:bold;font-size:6.5px;background:${subHeaderBg}`,
      span > 1 ? `colspan="${span}"` : ''
    );
  const row2 = `<tr>${[
    sub(t.columns.serialNumber),
    sub(t.columns.employeeName),
    sub(t.columns.designation),
    sub(t.columns.basicSalary),
    hasAllowances ? sub(t.columns.allowances, uniqueAllowances.length) : '',
    sub(t.columns.grossSalary),
    sub(t.columns.taxableSalary),
    sub(t.columns.paye),
    hasDeductions ? sub(t.columns.deductions, uniqueDeductions.length) : '',
    sub(t.columns.totalDed),
    sub(t.columns.netPayable),
    hasContributions ? sub(t.columns.employerContributions, uniqueContributions.length) : '',
    sub(t.columns.totalEmployerContributions),
    sub(t.columns.totalEmployerCost),
  ].join('')}</tr>`;

  // ---- Row 3: detailed column captions on the brand colour ----
  const head = (label: string) =>
    cell(esc(label), `font-weight:bold;font-size:6.2px;color:${contrastText}`);
  const row3 = `<tr style="background:${mainColor}">${[
    head('#'),
    head(''),
    head(''),
    head(t.columns.amount),
    ...uniqueAllowances.map((type) => head(type.label || type.name || t.labels.allowance)),
    head(t.columns.amount),
    head(t.columns.amount),
    head(t.columns.amount),
    ...uniqueDeductions.map((type) => head(type.label || t.labels.deduction)),
    head(t.columns.amount),
    head(t.columns.amount),
    ...uniqueContributions.map((type) => head(type.label || t.labels.contribution)),
    head(t.columns.total),
    head(t.columns.cost),
  ].join('')}</tr>`;

  // ---- Subtotal / totals rows ----
  const totalsRow = (
    label: string,
    figures: SheetTotals,
    lines: { allowances: SheetLine[]; deductions: SheetLine[]; contributions: SheetLine[] }
  ) => {
    const s = 'font-weight:bold;border-top:2px solid #000';
    const byType = (type: SheetLine, id: any, kind: 'allowance' | 'deduction' | 'contribution') =>
      num(
        calculateTotalAmtByType(
          type,
          id,
          kind,
          lines.allowances,
          lines.deductions,
          lines.contributions
        ),
        s
      );
    return `<tr>${[
      cell(esc(label), `${s};text-align:center`, 'colspan="3"'),
      num(figures.basicSalary, s),
      ...uniqueAllowances.map((type) => byType(type, type.allowance_type_id, 'allowance')),
      num(figures.grossSalary, s),
      num(figures.taxableSalary, s),
      num(figures.paye, s),
      ...uniqueDeductions.map((type) => byType(type, type.deduction_type_id, 'deduction')),
      num(figures.totalDeductions, s),
      num(figures.netSalary, s),
      ...uniqueContributions.map((type) =>
        byType(type, type.employer_contribution_type_id, 'contribution')
      ),
      num(figures.totalEmployerContributions, s),
      num(figures.totalEmployerCost, s),
    ].join('')}</tr>`;
  };

  // ---- Body ----
  const body = groupedRows
    .map((group) => {
      const header =
        groupBy !== 'none'
          ? `<tr>${cell(
              esc(
                `${group.label} (${(group.rows.length === 1
                  ? t.labels.employeeCountOne
                  : t.labels.employeeCountMany
                ).replace('{count}', String(group.rows.length))})`
              ),
              `font-weight:bold;font-size:7px;padding-top:12px;background:${lightColor}`,
              `colspan="${totalCols}"`
            )}</tr>`
          : '';
      const dataRows = group.rows
        .map((entry, index) => {
          const { run, computed } = entry;
          const bg = `background:${index % 2 === 0 ? '#FFFFFF' : lightColor}`;
          const employeeNumber = getEmployeeNumber(run);
          const nameCell = `${esc(getEmployeeName(run))}${
            employeeNumber
              ? `<div style="font-size:5.5px;color:#555555">${esc(employeeNumber)}</div>`
              : ''
          }`;
          return `<tr style="${bg}">${[
            cell(String(index + 1)),
            cell(nameCell),
            cell(esc(getDesignation(run))),
            cell(
              `${esc(fmt(computed.basicSalary))}${computed.proration ? ' *' : ''}`,
              `text-align:right;${computed.proration ? 'color:#B45309' : ''}`
            ),
            ...uniqueAllowances.map((type) => num(sumEmployeeLines(allowanceTypes, run, type))),
            num(computed.grossSalary),
            num(computed.taxableIncome),
            num(computed.paye),
            ...uniqueDeductions.map((type) => num(sumEmployeeLines(deductionTypes, run, type))),
            num(computed.totalDeductions),
            num(computed.netSalary),
            ...uniqueContributions.map((type) =>
              num(sumEmployeeLines(contributionTypes, run, type, true))
            ),
            num(computed.totalEmployerContributions),
            num(computed.totalEmployerCost),
          ].join('')}</tr>`;
        })
        .join('');
      const subtotal =
        groupBy !== 'none'
          ? totalsRow(
              `${t.labels.subtotal} — ${group.label}`,
              sumComputedTotals(group.rows),
              groupLines(group.rows, allowanceTypes, deductionTypes, contributionTypes)
            )
          : '';
      return header + dataRows + subtotal;
    })
    .join('');

  const grandTotals = totalsRow(t.columns.totals, totals, {
    allowances: allowanceTypes,
    deductions: deductionTypes,
    contributions: contributionTypes,
  });

  // ---- Summary panel ----
  const summaryLine = (label: string, amount: number, percent: string, sub: boolean) =>
    `<div class="summary">
      <div style="flex:5;${sub ? 'font-style:italic;padding-left:10px' : 'font-weight:bold'}">${esc(label)}</div>
      ${sub ? `<div style="flex:2;text-align:right;font-style:italic">${esc(fmt(amount))}</div><div style="flex:2"></div>` : `<div style="flex:2"></div><div style="flex:2;text-align:right;font-weight:bold">${esc(fmt(amount))}</div>`}
      <div style="flex:1;text-align:right;font-style:italic">${esc(percent)}</div>
    </div>`;
  const contributionTotal = (type: SheetLine) =>
    calculateTotalAmtByType(
      type,
      type.employer_contribution_type_id,
      'contribution',
      allowanceTypes,
      deductionTypes,
      contributionTypes
    ) || 0;
  const summary = [
    summaryLine(
      t.labels.grossPayByEmployer,
      grossByEmployer,
      percentOf(grossByEmployer, grossByEmployer),
      false
    ),
    summaryLine(
      t.labels.netEmployeePayment,
      netEmployeePayment,
      percentOf(netEmployeePayment, grossByEmployer),
      false
    ),
    summaryLine(
      t.labels.payrollTaxesBenefits,
      payrollTaxesAndBenefits,
      percentOf(payrollTaxesAndBenefits, grossByEmployer),
      false
    ),
    summaryLine(t.labels.payeDotted, totals.paye, percentOf(totals.paye, grossByEmployer), true),
    ...uniqueContributions.map((type) =>
      summaryLine(
        type.label || type.name || '',
        contributionTotal(type),
        percentOf(contributionTotal(type), grossByEmployer),
        true
      )
    ),
  ].join('');

  const prorated = rows.some((entry) => entry.computed.proration)
    ? `<div style="font-size:7px;color:#B45309;margin-top:6px">${esc(t.messages.proratedNotePdf)}</div>`
    : '';

  const dots =
    '.............................................................................................................';
  const signatureLine = (label: string) =>
    `<div class="signature"><div style="flex:7">${esc(label)}${dots}</div><div style="flex:3">${esc(t.labels.signature)}..................................</div></div>`;

  // Web <PdfPage size={allDetailed ? 'A3' : 'A4'} orientation='landscape'>: the organization's
  // letterhead; PdfLogo gives way to its header image.
  const letterhead = getLetterhead(organization, allDetailed ? 'A3' : 'A4', 'landscape');
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img style="max-width:110px;max-height:60px" src="${esc(organization.logo_path)}" />`
      : `<div style="font-size:12px">${esc(organization.name)}</div>`;
  const pageSize = allDetailed ? 'A3 landscape' : 'A4 landscape';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(`${t.labels.salarySheet} ${periodLabel}`)}</title>
<style>
  @page { size: ${pageSize}; margin: 16px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 8px; font-size: 7px; }
  table { border-collapse: collapse; width: 100%; font-size: 6.2px; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  .summary { display: flex; align-items: center; min-height: 16px; border-bottom: 0.5px solid #B8B8B8; font-size: 8px; }
  .signature { display: flex; align-items: center; min-height: 20px; border-bottom: 0.5px solid #B8B8B8; font-size: 10px; font-weight: bold; }
  ${letterheadCss(letterhead, '16px')}
</style></head><body>${letterheadBody(
    letterhead,
    `
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px">
    <div style="width:110px">${logo}</div>
    <div style="text-align:right">
      <div style="font-size:12px;font-weight:bold;margin-bottom:2px;color:${mainColor}">${esc(t.labels.salaryPayrollTitle)}</div>
      <div style="font-size:8px">${esc(periodLabel)}</div>
      ${selectedPeriod ? `<div style="font-size:8px;margin-top:1px">${esc(selectedPeriod)}</div>` : ''}
    </div>
  </div>
  <table>
    <thead>${row1}${row2}${row3}</thead>
    <tbody>${body}${grandTotals}</tbody>
  </table>
  <div style="margin-top:10px;width:56%">${summary}</div>
  ${prorated}
  <div style="margin-top:14px;width:100%">
    ${signatureLine(t.labels.preparedBy)}
    ${signatureLine(t.labels.verifiedBy)}
    <div style="font-size:9px;font-style:italic;margin:6px 0">${esc(
      `${t.labels.printedBy}: ${userName}   |   ${t.labels.printedOn}: ${readableDate(undefined, true)}`
    )}</div>
    ${signatureLine(t.labels.approvedBy)}
  </div>
`
  )}</body></html>`;
}
