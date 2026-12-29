import type {
  IncomeStatementData,
  IncomeStatementNode,
} from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { readableDate, twoDecimals } from '../../../dashboard/format';
import {
  esc,
  infoBlock,
  infoRow,
  LANDSCAPE_PRINT_SIZE,
  posReportDocument,
} from '../../../pos/reports/shared/posReportHtml';
import {
  amountByPeriod,
  ledgerTotal,
  sectionPeriodTotal,
  statementPeriods,
  statementSections,
  type StatementPeriod,
} from './incomeStatementData';

const t = dictionary.accounts.reports;

// The PDF shows at most this many period columns; more periods are merged into ranges.
const MAX_COLUMNS = 6;

const mergePeriods = (periods: StatementPeriod[]): StatementPeriod[][] => {
  if (periods.length <= MAX_COLUMNS) return periods.map((period) => [period]);
  const groupSize = Math.ceil(periods.length / MAX_COLUMNS);
  const groups: StatementPeriod[][] = [];
  for (let i = 0; i < periods.length; i += groupSize) {
    groups.push(periods.slice(i, i + groupSize));
  }
  return groups;
};

// On screen the sections are ledger-group trees; the PDF lists the individual ledgers flat.
const flattenLedgerLeaves = (nodes?: IncomeStatementNode[]): IncomeStatementNode[] =>
  (nodes || []).flatMap((node) =>
    Array.isArray(node.children) && node.children.length > 0
      ? flattenLedgerLeaves(node.children)
      : [{ ...node, name: node.name ?? node.ledger_name }]
  );

// A4 portrait up to two period columns, landscape from three (web orientation rule).
export const incomeStatementPrintSize = (reportData: IncomeStatementData) => {
  const { incomes, directExpenses, indirectExpenses } = statementSections(reportData);
  const periods = statementPeriods(
    flattenLedgerLeaves([...incomes, ...directExpenses, ...indirectExpenses])
  );
  return mergePeriods(periods).length < 3 ? undefined : LANDSCAPE_PRINT_SIZE;
};

// Port of live-repo accounts/reports/incomeStatement/IncomeStatementPDF.jsx: header, then per
// section its ledgers and a Total row, with Gross Profit and Net Income rows.
export function incomeStatementHtml({
  reportData,
  organization,
  printedBy,
}: {
  reportData: IncomeStatementData;
  organization: Organization;
  printedBy?: string;
}) {
  const mainColor = organization.settings?.main_color || '#2113AD';
  const contrastText = organization.settings?.contrast_text || 'black';
  const lightColor = organization.settings?.light_color || '#bec5da';

  const sections = statementSections(reportData);
  const incomes = flattenLedgerLeaves(sections.incomes);
  const directExpenses = flattenLedgerLeaves(sections.directExpenses);
  const indirectExpenses = flattenLedgerLeaves(sections.indirectExpenses);

  const periods = statementPeriods([...incomes, ...directExpenses, ...indirectExpenses]);
  const mergedPeriods = mergePeriods(periods);
  const withTotal = mergedPeriods.length > 1;

  const amountByPeriodGroup = (ledger: IncomeStatementNode, group: StatementPeriod[]) =>
    group.reduce((total, period) => total + amountByPeriod(ledger, period.period), 0);
  const groupTotal = (items: IncomeStatementNode[], group: StatementPeriod[]) =>
    group.reduce((sum, period) => sum + sectionPeriodTotal(items, period.period), 0);
  const total = (items: IncomeStatementNode[]) =>
    items.reduce((acc, ledger) => acc + ledgerTotal(ledger), 0);

  const totalRevenue = total(incomes);
  const totalCostOfRevenue = total(directExpenses);
  const totalOperatingExpenses = total(indirectExpenses);

  const reportPeriod = `${readableDate(reportData.filters.from, true)} - ${readableDate(reportData.filters.to, true)}`;
  const costCenters = reportData.filters.cost_centers;

  // Every column (Category, the periods, Total) has the same width.
  const columnCount = mergedPeriods.length + (withTotal ? 2 : 1);
  const colgroup = Array.from(
    { length: columnCount },
    () => `<col style="width:${100 / columnCount}%" />`
  ).join('');

  const cell = (
    content: string,
    {
      background,
      color,
      bold,
      right,
      indent,
      size = 8,
      padding = 2,
    }: {
      background: string;
      color?: string;
      bold?: boolean;
      right?: boolean;
      indent?: boolean;
      size?: number;
      padding?: number;
    }
  ) =>
    `<td style="background:${background};${color ? `color:${color};` : ''}${
      bold ? 'font-weight:bold;' : ''
    }font-size:${size}px;padding:${padding}px;${indent ? 'padding-left:12px;' : ''}${
      right ? 'text-align:right;' : ''
    }">${esc(content)}</td>`;

  const spacer = `<tr><td colspan="${columnCount}" style="height:2px;padding:0"></td></tr>`;

  // ====== HEADER =====
  const head = `<tr>${[
    t.incomeStatement.category,
    ...mergedPeriods.map((group) =>
      group.length === 1
        ? group[0].period
        : `${group[0].period} - ${group[group.length - 1].period}`
    ),
    ...(withTotal ? [t.common.total] : []),
  ]
    .map(
      (label) =>
        `<th style="background:${mainColor};color:${contrastText};font-weight:bold;font-size:12px;padding:4px">${esc(label)}</th>`
    )
    .join('')}</tr>`;

  // A section heading across the whole table.
  const heading = (label: string) =>
    `${spacer}<tr><td colspan="${columnCount}" style="background:${mainColor};color:${contrastText};font-weight:bold;font-size:8px;padding:4px">${esc(label)}</td></tr>`;

  const ledgerRows = (items: IncomeStatementNode[]) =>
    items
      .map((ledger, index) => {
        const background = index % 2 !== 0 ? lightColor : '#FFFFFF';
        return `<tr>${cell(ledger.name ?? '', { background, indent: true })}${mergedPeriods
          .map((group) =>
            cell(twoDecimals(amountByPeriodGroup(ledger, group)), { background, right: true })
          )
          .join('')}${
          withTotal ? cell(twoDecimals(ledgerTotal(ledger)), { background, right: true }) : ''
        }</tr>`;
      })
      .join('');

  // Total, Gross Profit and Net Income rows: per-period values, then the overall figure.
  const totalsRow = (
    label: string,
    value: (group: StatementPeriod[]) => number,
    overall: number,
    { header = false }: { header?: boolean } = {}
  ) => {
    const style = {
      background: mainColor,
      color: contrastText,
      bold: true,
      padding: header ? 4 : 2,
    };
    return `${header ? spacer : ''}<tr>${cell(label, { ...style, indent: !header })}${mergedPeriods
      .map((group) => cell(twoDecimals(value(group)), { ...style, right: true }))
      .join('')}${withTotal ? cell(twoDecimals(overall), { ...style, right: true }) : ''}</tr>`;
  };

  const table = `<table style="width:100%;table-layout:fixed">
  <colgroup>${colgroup}</colgroup>
  <thead>${head}</thead>
  <tbody>
    ${heading(t.incomeStatement.revenue)}
    ${ledgerRows(incomes)}
    ${totalsRow(t.common.total, (group) => groupTotal(incomes, group), totalRevenue)}
    ${heading(t.incomeStatement.costOfRevenue)}
    ${ledgerRows(directExpenses)}
    ${totalsRow(t.common.total, (group) => groupTotal(directExpenses, group), totalCostOfRevenue)}
    ${totalsRow(
      t.incomeStatement.grossProfit,
      (group) => groupTotal(incomes, group) - groupTotal(directExpenses, group),
      totalRevenue - totalCostOfRevenue,
      { header: true }
    )}
    ${heading(t.incomeStatement.operatingExpenses)}
    ${ledgerRows(indirectExpenses)}
    ${totalsRow(
      t.common.total,
      (group) => groupTotal(indirectExpenses, group),
      totalOperatingExpenses
    )}
    ${totalsRow(
      t.incomeStatement.netIncome,
      (group) =>
        groupTotal(incomes, group) -
        groupTotal(directExpenses, group) -
        groupTotal(indirectExpenses, group),
      totalRevenue - totalCostOfRevenue - totalOperatingExpenses,
      { header: true }
    )}
  </tbody>
</table>`;

  const info = infoRow(
    [
      ...(costCenters.length !== 0
        ? [
            infoBlock(
              organization,
              t.common.costCenters,
              costCenters.map((costCenter) => costCenter.name).join(', '),
              2
            ),
          ]
        : []),
      infoBlock(organization, t.common.printedBy, printedBy ?? ''),
      infoBlock(organization, t.common.printedOn, readableDate(undefined, true)),
    ],
    10
  );

  return posReportDocument({
    organization,
    title: t.incomeStatement.title,
    subtitle: [reportPeriod],
    landscape: mergedPeriods.length >= 3,
    body: `<div style="margin-top:10px">${info}</div>${table}`,
  });
}
