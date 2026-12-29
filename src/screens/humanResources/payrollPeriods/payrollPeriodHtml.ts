// Port of live-repo payrollPeriods/PayrollPeriodPDF.tsx. Web draws an A3 landscape
// @react-pdf document; mobile writes the same layout as HTML for the WebView and expo-print.
import type { Organization } from '../../../auth/types';
import { dictionary } from '../../../i18n';
import { esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../components/documents/letterhead';
import {
  buildPeriodEmployees,
  computePeriodTotals,
  employeeComputedTotals,
  findTypeAmount,
  periodLabelFor,
  totalByType,
  type PeriodViewData,
} from './payrollPeriodView';

const pv = dictionary.hr.payrollPeriods.periodView;

// A3 landscape in points, for expo-print.
export const A3_LANDSCAPE = { width: 1191, height: 842 };

const DOTS_LONG = ' ' + '.'.repeat(100);
const DOTS_SHORT = '.'.repeat(30);

const fmt = (value: number) =>
  value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const percentOf = (part: number, total: number) => {
  if (!total) return '0%';
  return `${Math.round((part / total) * 100)}%`;
};

const getEmployeeName = (employee: { first_name?: string; last_name?: string }) =>
  `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || '-';

export function payrollPeriodHtml(organization: Organization, data: PeriodViewData) {
  const { period, runs = [], hasTypes, employeeTypes, uniqueTypes } = data;
  const settings = (organization as any)?.settings;
  const mainColor = settings?.main_color || '#2113AD';
  const lightColor = settings?.light_color || '#d9dfef';
  const contrastText = settings?.contrast_text || '#FFFFFF';

  // Web PDF computes the month correctly ((month ?? 1) - 1), unlike the on-screen dialog.
  const periodLabel = periodLabelFor(period, runs, (period?.month ?? 1) - 1);

  const hasAllowances = hasTypes?.hasAllowances;
  const hasDeductions = hasTypes?.hasDeductions;
  const hasContributions = hasTypes?.hasContributions;
  const allowanceTypes = employeeTypes?.employeeAllowances ?? [];
  const deductionTypes = employeeTypes?.employeeDeductions ?? [];
  const contributionTypes = employeeTypes?.employeecontributions ?? [];
  const uniqueAllowances = uniqueTypes?.unique_allowances_types ?? [];
  const uniqueDeductions = (uniqueTypes?.unique_deductions_types ?? []).filter(
    (type: any) => type.deduction_type_id !== null
  );
  const uniqueContributions = uniqueTypes?.unique_contributions_types ?? [];
  const lists = { allowanceTypes, deductionTypes, contributionTypes };

  const payrollTotals = computePeriodTotals(runs);
  const totalContributions = uniqueContributions.reduce(
    (sum: number, type: any) =>
      sum + (totalByType(lists, type, type.employer_contribution_type_id, 'contribution') ?? 0),
    0
  );
  const grossByEmployer = payrollTotals.totalEmpCost;
  const netEmployeePayment = payrollTotals.totalNetPay;
  const payrollTaxesAndBenefits = payrollTotals.totalPaye + totalContributions;
  const summaryTotal = grossByEmployer + netEmployeePayment + payrollTaxesAndBenefits;

  // ---- Column flex layout (same numbers as the web PDF) ----
  const costCenterFlex = 2;
  const serialFlex = 0.5;
  const nameFlex = 2.5;
  const designationFlex = 1.8;
  const colFlex = 1.5;
  const recruitmentFlex = serialFlex + nameFlex + designationFlex;
  // WEB-QUIRK kept: with no deductions the EMPLOYEE band still reserves one extra column.
  const employeeFlex =
    colFlex *
    (2 +
      (hasAllowances ? uniqueAllowances.length : 0) +
      (hasDeductions ? uniqueDeductions.length : 1));
  const employerFlex = colFlex * (2 + (hasContributions ? uniqueContributions.length : 0));
  const identifierFlex = costCenterFlex + recruitmentFlex;

  const group = (flex: number, label: string, background: string) =>
    `<div class="group" style="flex:${flex};background:${background};color:${mainColor};border-color:${mainColor}">${esc(label)}</div>`;
  const head = (flex: number, label: string, right = false) =>
    `<div class="hc" style="flex:${flex};color:${contrastText};border-color:${mainColor};${right ? 'text-align:right' : ''}">${esc(label)}</div>`;
  const cell = (flex: number, value: string, right = false) =>
    `<div class="c" style="flex:${flex};${right ? 'text-align:right' : ''}">${value}</div>`;
  const num = (value: number) => cell(colFlex, esc(fmt(value)), true);

  // ---- Group header + column header ----
  const groupRow = `<div class="row">${group(costCenterFlex, pv.costCenterUpper, '#FFFFFF')}${group(recruitmentFlex, pv.recruitmentUpper, '#FFFFFF')}${group(employeeFlex, pv.employeeUpper, lightColor)}${group(employerFlex, pv.employerUpper, '#FFFFFF')}</div>`;

  const headerCells = [
    head(costCenterFlex, pv.costCenter),
    head(serialFlex, pv.sn),
    head(nameFlex, pv.employeeCol),
    head(designationFlex, pv.designation),
    head(colFlex, pv.basicSalary),
    ...(hasAllowances
      ? uniqueAllowances.map((type: any) => head(colFlex, type.label || pv.allowance))
      : []),
    head(colFlex, pv.gross),
    ...(hasDeductions
      ? uniqueDeductions.map((type: any) => head(colFlex, type.label || pv.deduction))
      : []),
    head(colFlex, pv.paye),
    head(colFlex, pv.netPayable),
    ...(hasContributions
      ? uniqueContributions.map((type: any) => head(colFlex, type.label || pv.contribution))
      : []),
    head(colFlex, pv.totalEmprCost),
  ].join('');
  const headerRow = `<div class="row" style="background:${mainColor}">${headerCells}</div>`;

  // ---- Data rows, grouped by run (cost center) ----
  const dataRows = runs
    .map((run, groupIndex) => {
      const background = groupIndex % 2 === 0 ? '#FFFFFF' : lightColor;
      return buildPeriodEmployees(run)
        .map((entry, empIndex) => {
          const computed = employeeComputedTotals(entry);
          const contractId = run.payslips[entry.slipIndex]?.contract?.id;
          const designation = run.payslips[entry.slipIndex]?.contract?.designation?.title || '-';
          const name = `<div>${esc(getEmployeeName(entry))}</div>${
            entry.employee_number ? `<div class="empno">(${esc(entry.employee_number)})</div>` : ''
          }`;
          const cells = [
            cell(costCenterFlex, empIndex === 0 ? esc(run.cost_center?.name || '-') : ''),
            cell(serialFlex, String(empIndex + 1)),
            cell(nameFlex, name),
            cell(designationFlex, esc(designation)),
            num(entry.basic_salary),
            ...(hasAllowances
              ? uniqueAllowances.map((type: any) =>
                  num(findTypeAmount(allowanceTypes, contractId, type, 'allowance_type_id'))
                )
              : []),
            num(computed.grossSalary),
            ...(hasDeductions
              ? uniqueDeductions.map((type: any) =>
                  num(findTypeAmount(deductionTypes, contractId, type, 'deduction_type_id'))
                )
              : []),
            num(entry.paye ?? 0),
            num(computed.netPay),
            ...(hasContributions
              ? uniqueContributions.map((type: any) =>
                  num(
                    findTypeAmount(
                      contributionTypes,
                      contractId,
                      type,
                      'employer_contribution_type_id'
                    )
                  )
                )
              : []),
            num(computed.totalEmpCost),
          ].join('');
          return `<div class="row nobreak" style="background:${background}">${cells}</div>`;
        })
        .join('');
    })
    .join('');

  // ---- Totals row ----
  const totalCells = [
    head(identifierFlex, ''),
    head(colFlex, fmt(payrollTotals.totalBasicSalary), true),
    ...(hasAllowances
      ? uniqueAllowances.map((type: any) =>
          head(
            colFlex,
            fmt(totalByType(lists, type, type.allowance_type_id, 'allowance') ?? 0),
            true
          )
        )
      : []),
    head(colFlex, fmt(payrollTotals.totalGross), true),
    ...(hasDeductions
      ? uniqueDeductions.map((type: any) =>
          head(
            colFlex,
            fmt(totalByType(lists, type, type.deduction_type_id, 'deduction') ?? 0),
            true
          )
        )
      : []),
    head(colFlex, fmt(payrollTotals.totalPaye), true),
    head(colFlex, fmt(payrollTotals.totalNetPay), true),
    ...(hasContributions
      ? uniqueContributions.map((type: any) =>
          head(
            colFlex,
            fmt(totalByType(lists, type, type.employer_contribution_type_id, 'contribution') ?? 0),
            true
          )
        )
      : []),
    head(colFlex, fmt(payrollTotals.totalEmpCost), true),
  ].join('');
  const totalsRow = `<div class="row nobreak" style="background:${mainColor}">${totalCells}</div>`;

  // ---- Summary ----
  const summaryMain = (label: string, amount: number) =>
    `<div class="srow"><div class="slabel">${esc(label)}</div><div class="sblank"></div><div class="samount">${esc(fmt(amount))}</div><div class="spct">${esc(percentOf(amount, grossByEmployer))}</div></div>`;
  const summarySub = (label: string, amount: number) =>
    `<div class="srow"><div class="ssublabel">${esc(label)}</div><div class="ssubamount">${esc(fmt(amount))}</div><div class="sblank"></div><div class="spct">${esc(percentOf(amount, grossByEmployer))}</div></div>`;

  const summary = [
    summaryMain(pv.grossPayByEmployer, grossByEmployer),
    summaryMain(pv.netEmployeePayment, netEmployeePayment),
    summaryMain(pv.payrollTaxesBenefits, payrollTaxesAndBenefits),
    summarySub(pv.payeDotted, payrollTotals.totalPaye),
    ...uniqueContributions.map((type: any) =>
      summarySub(
        type.label,
        totalByType(lists, type, type.employer_contribution_type_id, 'contribution') ?? 0
      )
    ),
    `<div class="srow" style="border-top:1px solid #000"><div class="slabel"></div><div class="sblank"></div><div class="samount">${esc(fmt(summaryTotal))}</div><div class="spct"></div></div>`,
  ].join('');

  // ---- Signatures ----
  const signature = (label: string) =>
    `<div class="sigrow"><div class="siglabel">${esc(`${label}${DOTS_LONG}`)}</div><div class="sigtext">${esc(`${pv.signature}${DOTS_SHORT}`)}</div></div>`;

  // Web <PdfPage size='A3' orientation='landscape'>: the organization's letterhead; PdfLogo
  // gives way to its header image.
  const letterhead = getLetterhead(organization, 'A3', 'landscape');
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img style="max-width:110px;max-height:70px" src="${esc(organization.logo_path)}" />`
      : `<div style="font-size:12px">${esc(organization.name)}</div>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(`${pv.salaryPayroll} ${periodLabel}`)}</title>
<style>
  @page { size: A3 landscape; margin: 16px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 16px; font-size: 7px; }
  .row { display: flex; flex-direction: row; }
  .nobreak { break-inside: avoid; }
  .group { padding: 4px; font-size: 7px; font-weight: bold; text-align: center; border: 1px solid; }
  .hc { padding: 3px; font-size: 6.5px; font-weight: bold; border: 0.5px solid; }
  .c { padding: 3px; font-size: 6.2px; border: 0.5px solid #C5C5C5; }
  .empno { font-size: 5.5px; color: #777777; }
  .summary { margin-top: 10px; width: 56%; }
  .srow { display: flex; align-items: center; min-height: 16px; border-bottom: 0.5px solid #B8B8B8; }
  .slabel { flex: 5; font-size: 8px; font-weight: bold; padding-right: 6px; }
  .ssublabel { flex: 5; font-size: 8px; font-style: italic; padding-left: 10px; padding-right: 6px; }
  .samount { flex: 2; font-size: 8px; font-weight: bold; text-align: right; }
  .ssubamount { flex: 2; font-size: 8px; font-style: italic; text-align: right; }
  .sblank { flex: 2; }
  .spct { flex: 1; font-size: 8px; font-style: italic; text-align: right; }
  .sigs { margin-top: 14px; width: 100%; }
  .sigrow { display: flex; align-items: center; min-height: 20px; border-bottom: 0.5px solid #B8B8B8; }
  .siglabel { flex: 7; font-size: 10px; font-weight: bold; overflow: hidden; white-space: nowrap; }
  .sigtext { flex: 3; font-size: 10px; font-weight: bold; }
  ${letterheadCss(letterhead, '16px')}
</style></head><body>${letterheadBody(
    letterhead,
    `
  <div class="row" style="justify-content:space-between;align-items:flex-start;margin-bottom:10px">
    <div style="width:110px">${logo}</div>
    <div style="text-align:right">
      <div style="font-size:12px;font-weight:bold;margin-bottom:2px;color:${mainColor}">${esc(pv.salaryPayrollUpper)}</div>
      <div style="font-size:8px">${esc(periodLabel)}</div>
    </div>
  </div>
  <div>${groupRow}${headerRow}${dataRows}${totalsRow}</div>
  <div class="summary">${summary}</div>
  <div class="sigs">${signature(pv.preparedBy)}${signature(pv.verifiedBy)}${signature(pv.approvedBy)}</div>
`
  )}</body></html>`;
}
