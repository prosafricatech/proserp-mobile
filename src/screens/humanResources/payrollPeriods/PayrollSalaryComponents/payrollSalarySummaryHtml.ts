// Port of live-repo payrollPeriods/PayrollSalaryComponents/PayrollSalarySummaryReportDocument.tsx.
// Web draws it with @react-pdf; mobile writes the same A4 layout as HTML for DocumentViewer.
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { esc } from '../../../../components/documents/documentHtml';
import { hrColors, hrDocument, hrField, hrRow } from '../../hrDocumentHtml';
import type { SalarySummaryResponse } from './salarySummaryTypes';

const t = dictionary.hr.payrollPeriods.salaryComponents;

// Web formatCurrency / formatNumber: toLocaleString(undefined, …).
const formatCurrency = (value: number | string | null | undefined) =>
  Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatNumber = (value: number | string | null | undefined) =>
  Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

export function payrollSalarySummaryHtml({
  data,
  periodLabel,
  selectedCostCenters,
  organization,
}: {
  data: SalarySummaryResponse;
  periodLabel: string;
  selectedCostCenters: { name: string }[];
  organization: Organization;
}) {
  const { main, light, contrast } = hrColors(organization);
  const allowances = data?.salary_components?.allowances ?? [];
  const deductions = data?.deductions ?? [];
  const employerContributions = data?.employer_contributions ?? [];
  const summary = data?.summary;

  const costCentersLabel = selectedCostCenters.length
    ? selectedCostCenters.map((cc) => cc.name).join(', ')
    : `${organization?.name || t.all} (${t.companyWide})`;

  const th = (label: string, right = false, extra = '') =>
    `<div class="th" style="flex:1;background:${main};color:${contrast};${right ? 'text-align:right;' : ''}${extra}">${esc(label)}</div>`;
  const td = (value: string, bg: string, right = false) =>
    `<div class="td" style="flex:1;background:${bg};${right ? 'text-align:right;' : ''}">${esc(value)}</div>`;

  const summaryTable = `<div style="margin-bottom:12px;width:50%">
    <div class="row">${th(t.summary, false, 'text-align:center;')}</div>
    <div class="row">${td(t.basicSalary, '#FFFFFF')}${td(formatCurrency(data?.salary_components?.basic_salary?.total), '#FFFFFF', true)}</div>
    <div class="row">${td(t.grossSalary, light)}${td(formatCurrency(data?.salary_components?.gross_salary), light, true)}</div>
    <div class="row">${td(t.netSalary, '#FFFFFF')}${td(formatCurrency(data?.net_salary?.total), '#FFFFFF', true)}</div>
  </div>`;

  const sections = [
    { title: t.allowances, rows: allowances },
    { title: t.deductions, rows: deductions },
    { title: t.employerContributions, rows: employerContributions },
  ]
    .filter((section) => section.rows.length > 0)
    .map((section) => {
      const sectionTotal = section.rows.reduce((sum, row) => sum + Number(row.total ?? 0), 0);
      const rows = section.rows
        .map((row, index) => {
          const bg = index % 2 === 0 ? '#FFFFFF' : light;
          return `<div class="row">${td(row.type_name || row.label || row.name || '-', bg)}${td(
            formatCurrency(row.total),
            bg,
            true
          )}</div>`;
        })
        .join('');
      return `<div style="margin-bottom:10px">
        <div style="text-align:center;font-size:12px">${esc(section.title)}</div>
        <div class="row">${th(t.name)}${th(t.value, true)}</div>
        ${rows}
        <div class="row">${th(t.total)}${th(formatCurrency(sectionTotal), true)}</div>
      </div>`;
    })
    .join('');

  const body = [
    hrRow(
      [
        hrField(organization, t.period, [periodLabel], 1.5),
        hrField(organization, t.costCenters, [costCentersLabel]),
        hrField(organization, t.printedOn, [readableDate(undefined, true)]),
      ],
      10
    ),
    hrRow(
      [
        hrField(organization, t.employees, [formatNumber(summary?.total_employees)]),
        hrField(organization, t.payrollRuns, [formatNumber(summary?.total_payroll_runs)]),
        hrField(organization, t.totalEmployerCost, [formatCurrency(summary?.total_employer_cost)]),
      ],
      12
    ),
    summaryTable,
    sections,
  ].join('');

  return hrDocument({
    organization,
    documentTitle: `${t.reportTitle} ${periodLabel}`,
    heading: t.reportTitle,
    body,
  });
}
