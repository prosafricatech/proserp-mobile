// Port of live-repo payrollPeriods/PayrollComparison/PayrollComparisonReportDocument.tsx.
// Web draws it with @react-pdf; mobile writes the same A4 layout as HTML for DocumentViewer.
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { esc } from '../../../../components/documents/documentHtml';
import { hrColors, hrDocument, hrField, hrRow } from '../../hrDocumentHtml';
import type { ComparisonResponse, ComparisonMetric } from './comparisonTypes';

const t = dictionary.hr.payrollPeriods.comparison;

// Web formatCurrency: toLocaleString(undefined, 2 decimals).
const formatCurrency = (value: number | string | null | undefined) =>
  Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDiff = (diff: number, pctChange: number | null) => {
  const sign = diff > 0 ? '+' : diff < 0 ? '-' : '';
  const pct = pctChange !== null ? ` (${Math.abs(pctChange)}%)` : '';
  return `${sign}${formatCurrency(Math.abs(diff))}${pct}`;
};

const diffColor = (diff: number) => {
  if (diff > 0) return '#B45309';
  if (diff < 0) return '#15803D';
  return '#000000';
};

type Row = { label: string; a?: number; b?: number; diff: number; pct: number | null };

function table(organization: Organization, firstColumn: string, a: string, b: string, rows: Row[]) {
  const { main, light, contrast } = hrColors(organization);
  const th = (label: string, right = false) =>
    `<div class="th" style="flex:1;background:${main};color:${contrast};${right ? 'text-align:right' : ''}">${esc(label)}</div>`;
  const body = rows
    .map((row, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const td = (value: string, extra = '') =>
        `<div class="td" style="flex:1;background:${bg};${extra}">${esc(value)}</div>`;
      return `<div class="row">${td(row.label)}${td(formatCurrency(row.a), 'text-align:right;')}${td(
        formatCurrency(row.b),
        'text-align:right;'
      )}${td(formatDiff(row.diff, row.pct), `text-align:right;color:${diffColor(row.diff)};`)}</div>`;
    })
    .join('');
  return `<div class="row">${th(firstColumn)}${th(a, true)}${th(b, true)}${th(t.difference, true)}</div>${body}`;
}

export function payrollComparisonHtml({
  data,
  periodALabel,
  periodBLabel,
  selectedCostCenters,
  organization,
}: {
  data: ComparisonResponse;
  periodALabel: string;
  periodBLabel: string;
  selectedCostCenters: { name: string }[];
  organization: Organization;
}) {
  const comparison = data?.comparison;
  const vs = t.vs.replace('{a}', periodALabel).replace('{b}', periodBLabel);

  const metrics = (
    [
      { label: t.totalEmployerCost, metric: comparison?.total_employer_cost },
      { label: t.basicSalary, metric: comparison?.basic_salary },
      { label: t.grossSalary, metric: comparison?.gross_salary },
      { label: t.netSalary, metric: comparison?.net_salary },
      {
        label: t.employerContributionsTotal,
        metric: comparison?.employer_contributions_total,
      },
      { label: t.totalEmployees, metric: comparison?.total_employees },
    ] as { label: string; metric?: ComparisonMetric }[]
  ).filter((row) => row.metric);

  const costCentersLabel = selectedCostCenters.length
    ? selectedCostCenters.map((cc) => cc.name).join(', ')
    : `${organization?.name || t.all} (${t.companyWide})`;

  const metricsTable = table(
    organization,
    t.metric,
    periodALabel,
    periodBLabel,
    metrics.map(({ label, metric }) => ({
      label,
      a: metric?.period_a,
      b: metric?.period_b,
      diff: metric?.diff ?? 0,
      pct: metric?.pct_change ?? null,
    }))
  );

  const sections = [
    { title: t.allowances, rows: comparison?.allowances ?? [] },
    { title: t.deductions, rows: comparison?.deductions ?? [] },
    { title: t.employerContributions, rows: comparison?.employer_contributions ?? [] },
  ]
    .filter((section) => section.rows.length > 0)
    .map(
      (section) =>
        `<div style="margin-bottom:10px"><div style="text-align:center;font-size:12px">${esc(
          section.title
        )}</div>${table(
          organization,
          t.type,
          periodALabel,
          periodBLabel,
          section.rows.map((row) => ({
            label: row.type_name || '-',
            a: row.period_a,
            b: row.period_b,
            diff: row.diff,
            pct: row.pct_change,
          }))
        )}</div>`
    )
    .join('');

  const body = [
    hrRow(
      [
        hrField(organization, t.comparing, [vs], 1.5),
        hrField(organization, t.costCenters, [costCentersLabel]),
        hrField(organization, t.printedOn, [readableDate(undefined, true)]),
      ],
      10
    ),
    `<div style="margin-bottom:12px">${metricsTable}</div>`,
    sections,
  ].join('');

  return hrDocument({
    organization,
    documentTitle: `${t.title} ${vs}`,
    heading: t.title,
    body,
  });
}
