import type { PayslipLine } from '../../../api/modules/humanResources/myHr/payslips/services';
import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../components/documents/letterhead';
import { dictionary } from '../../../i18n';
import { formatPayslipPeriod, getEmployeeName } from './payrollUtils';
import type { MappedPayslip } from './PayslipViewDialog';

const t = dictionary.myHr.payslips.pdf;
const months = dictionary.myHr.payslips.months;
const PRORATED = '#B45309';

// PayslipPDF fmt(): always two decimals.
const fmt = (value?: number | null) =>
  (value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// 80mm x 297mm, the size web passes to react-pdf for the thermal version (in points).
export const THERMAL_PAGE = { width: 80 * 2.83465, height: 297 * 2.83465 };

const logo = (organization: Organization) =>
  organization.logo_path
    ? `<img class="logo" src="${esc(organization.logo_path)}" />`
    : `<div class="major">${esc(organization.name)}</div>`;

const proratedNote = (payslip: MappedPayslip) =>
  payslip.proration
    ? t.proratedNote
        .replace('{active}', String(payslip.proration.active_days))
        .replace('{total}', String(payslip.proration.total_days))
        .replace('{full}', fmt(payslip.full_basic_salary))
    : '';

const styles = (pageSize: string, padding: number, extraCss = '') => `<style>
  @page { size: ${pageSize}; margin: ${padding}px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: ${padding}px; }
  .row { display: flex; flex-direction: row; }
  .logo { max-width: 130px; max-height: 70px; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .th { font-size: 10px; font-weight: bold; padding: 4px; }
  .td { font-size: 8px; padding: 2px; }
  .num { text-align: right; }
  .footer { text-align: center; font-size: 9px; margin-top: 12px; }
  ${extraCss}
</style>`;

// Port of live-repo payrollRuns/PayslipPDF.tsx (A4 version).
function payslipA4(payslip: MappedPayslip, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const employeeName = getEmployeeName(payslip.employee);
  const employeeNo = payslip.employee?.employee_number || payslip.employee_number || t.notAvailable;
  const period = formatPayslipPeriod(payslip, months);
  // Web <PdfPage size='A4'>: the organization's letterhead (the 80mm version keeps <Page>).
  const letterhead = getLetterhead(organization);

  const head = (label: string, flex: number, right = false) =>
    `<div class="th" style="flex:${flex};background:${main};color:${contrast};${right ? 'text-align:right' : ''}">${esc(label)}</div>`;
  const cell = (label: string, flex: number, bg: string, extra = '') =>
    `<div class="td" style="flex:${flex};background:${bg};${extra}">${label}</div>`;
  const summary = (label: string, value: string, bg: string, color?: string) =>
    `<div class="row">${cell(esc(label), 3, bg)}${cell(value, 1.5, bg, `text-align:right;${color ? `color:${color}` : ''}`)}</div>`;

  const breakdown = (title: string, lines: PayslipLine[], markProrated: boolean) =>
    lines.length
      ? `<div style="margin-bottom:15px">
          <div class="mid" style="color:${main};margin-bottom:5px">${esc(title)}</div>
          <div class="row">${head(t.label, 3)}${head(t.amount, 1.5, true)}</div>
          ${lines
            .map((item, index) => {
              const bg = index % 2 === 0 ? '#FFFFFF' : light;
              const prorated = markProrated && item.full_amount != null;
              return `<div class="row">${cell(`${esc(item.label)}${prorated ? ' *' : ''}`, 3, bg)}${cell(
                fmt(item.amount),
                1.5,
                bg,
                `text-align:right;${prorated ? `color:${PRORATED}` : ''}`
              )}</div>`;
            })
            .join('')}
        </div>`
      : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(t.docTitle.replace('{name}', employeeName))}</title>
${styles('A4', 30, letterheadCss(letterhead, '30px'))}</head><body>${letterheadBody(
    letterhead,
    `
  <div class="row" style="margin-bottom:20px">
    <div style="flex:1">${letterhead.header ? '' : logo(organization)}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(t.title)}</div>
      <div class="mid">${esc(period)}</div>
    </div>
  </div>
  <div class="row" style="margin-bottom:15px">
    <div style="flex:1;padding:2px"><div class="min" style="color:${main}">${esc(t.employeeName)}</div><div class="min">${esc(employeeName)}</div></div>
    <div style="flex:1;padding:2px"><div class="min" style="color:${main}">${esc(t.employeeNo)}</div><div class="min">${esc(employeeNo)}</div></div>
    <div style="flex:1;padding:2px"><div class="min" style="color:${main}">${esc(t.company)}</div><div class="min">${esc(organization.name || '-')}</div></div>
  </div>
  <div style="margin-bottom:15px">
    <div class="row">${head(t.description, 3)}${head(t.amount, 1.5, true)}</div>
    ${summary(`${t.basicSalary}${payslip.proration ? ' *' : ''}`, fmt(payslip.basic_salary), '#FFFFFF', payslip.proration ? PRORATED : undefined)}
    ${payslip.proration ? `<div style="font-size:7px;color:${PRORATED};margin-bottom:2px">${esc(proratedNote(payslip))}</div>` : ''}
    ${summary(t.grossSalary, fmt(payslip.gross_salary), light)}
    ${summary(t.totalAllowances, fmt(payslip.total_allowances), '#FFFFFF')}
    ${summary(t.totalDeductions, fmt(payslip.total_deductions), light)}
    ${summary(t.paye, fmt(payslip.paye), '#FFFFFF')}
    <div class="row" style="margin-top:4px">${head(t.netPay, 3)}<div class="th" style="flex:1.5;background:${main};color:${contrast};text-align:right">${fmt(payslip.net_salary)}</div></div>
  </div>
  ${breakdown(t.allowancesBreakdown, payslip.allowances, true)}
  ${breakdown(t.deductionsBreakdown, payslip.deductions, false)}
  ${breakdown(t.employerContributions, payslip.employer_contributions, false)}
  ${letterhead.footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'}
`
  )}</body></html>`;
}

// Port of live-repo payrollRuns/PayslipPDF.tsx (80mm thermal version).
function payslipThermal(payslip: MappedPayslip, organization: Organization) {
  const employeeName = getEmployeeName(payslip.employee);
  const employeeNo = payslip.employee?.employee_number || payslip.employee_number || t.notAvailable;
  const period = formatPayslipPeriod(payslip, months);

  const pair = (label: string, value: string, margin: number) =>
    `<div class="row" style="margin-bottom:${margin}px"><div class="min" style="flex:1">${esc(label)}</div><div class="min" style="flex:1.5;text-align:right">${esc(value)}</div></div>`;
  const line = (label: string, value: string, extra = '') =>
    `<div class="row"><div class="td" style="flex:2">${esc(label)}</div><div class="td" style="flex:1.5;text-align:right;${extra}">${value}</div></div>`;
  const breakdown = (title: string, lines: PayslipLine[], markProrated: boolean) =>
    lines.length
      ? `<div style="margin-bottom:8px">
          <div class="min" style="font-weight:bold;text-decoration:underline;margin-bottom:2px">${esc(title)}</div>
          ${lines
            .map((item) => {
              const prorated = markProrated && item.full_amount != null;
              return `<div class="row"><div class="min" style="flex:2">${esc(item.label)}${prorated ? ' *' : ''}</div><div class="min" style="flex:1;text-align:right;${prorated ? `color:${PRORATED}` : ''}">${fmt(item.amount)}</div></div>`;
            })
            .join('')}
        </div>`
      : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(t.docTitle.replace('{name}', employeeName))}</title>
${styles('80mm 297mm', 10)}</head><body>
  <div class="row" style="margin-bottom:10px;justify-content:center">${logo(organization)}</div>
  <div style="margin-bottom:8px;text-align:center">
    <div class="mid" style="font-weight:bold">${esc(t.title)}</div>
    <div class="mid">${esc(organization.name)}</div>
  </div>
  ${pair(t.employeeColon, employeeName, 4)}
  ${pair(t.empNoColon, employeeNo, 4)}
  ${pair(t.periodColon, period, 8)}
  <div style="margin-bottom:8px">
    <div class="row"><div class="th" style="flex:2">${esc(t.item)}</div><div class="th" style="flex:1.5;text-align:right">${esc(t.amount)}</div></div>
    <div style="border-top:1px solid #ddd">${line(`${t.basicSalary}${payslip.proration ? ' *' : ''}`, fmt(payslip.basic_salary), payslip.proration ? `color:${PRORATED}` : '')}</div>
    ${payslip.proration ? `<div style="font-size:6px;color:${PRORATED};margin-bottom:2px">${esc(proratedNote(payslip))}</div>` : ''}
    ${line(t.grossSalary, fmt(payslip.gross_salary))}
    ${line(t.totalAllowances, fmt(payslip.total_allowances))}
    ${line(t.totalDeductions, fmt(payslip.total_deductions))}
    ${line(t.paye, fmt(payslip.paye))}
    <div class="row" style="border-top:1px solid #000;margin-top:2px"><div class="th" style="flex:2">${esc(t.netPay)}</div><div class="th" style="flex:1.5;text-align:right">${fmt(payslip.net_salary)}</div></div>
  </div>
  ${breakdown(t.allowances, payslip.allowances, true)}
  ${breakdown(t.deductions, payslip.deductions, false)}
  ${breakdown(t.employerContributions, payslip.employer_contributions, false)}
  <div class="footer" style="margin-top:15px">Powered by: proserp.co.tz</div>
</body></html>`;
}

export const payslipHtml = (
  payslip: MappedPayslip,
  organization: Organization,
  thermalPrinter: boolean
) => (thermalPrinter ? payslipThermal(payslip, organization) : payslipA4(payslip, organization));
