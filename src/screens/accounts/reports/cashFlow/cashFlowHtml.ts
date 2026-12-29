import type {
  CashFlowAmount,
  CashFlowColumns,
  CashFlowLine,
  CashFlowReport,
} from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import type { Organization } from '../../../../auth/types';
import { dictionary, format } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import {
  documentColors,
  infoBlock,
  infoRow,
  posReportDocument,
  table,
  td,
  th,
} from '../../../pos/reports/shared/posReportHtml';

const t = dictionary.accounts.reports;
const x = dictionary.accountsExtra.otherReports.cashFlow;

// Port of money() in live-repo accounts/reports/"cash flow"/CashFlowOnScreen.jsx: negative
// amounts in brackets, as cash flow statements are conventionally written.
export const cashFlowMoney = (amount: CashFlowAmount | undefined) => {
  const value = Number(amount ?? 0);
  const text = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `(${text})` : text;
};

// A period column each, then the Total column when there is more than one period.
export const cashFlowColumnCount = (reportData: CashFlowReport) =>
  reportData.periods.length + (reportData.periods.length > 1 ? 1 : 0);

type PdfRowType = 'section' | 'subheading' | 'line' | 'total' | 'grand';

type PdfRow = { label: string; amounts: CashFlowAmount[] | null; type: PdfRowType };

// Port of pdfRows() in CashFlow.jsx: the statement as flat rows. The PDF has no expandable
// ledgers, so each line stands on its own; each row carries one amount per column.
function pdfRows(reportData: CashFlowReport): PdfRow[] {
  const hasTotal = reportData.periods.length > 1;
  const rows: PdfRow[] = [];
  const cells = (columns: CashFlowColumns | null) =>
    columns ? [...columns.values, ...(hasTotal ? [columns.total] : [])] : null;
  const add = (label: string, columns: CashFlowColumns | null, type: PdfRowType = 'line') =>
    rows.push({ label, amounts: cells(columns), type });
  const addLine = (line: CashFlowLine) =>
    add(line.label, { values: line.values, total: line.total });
  const { operating, investing, financing } = reportData;

  add(x.operatingActivities, null, 'section');
  add(x.netProfit, reportData.net_profit);
  if (operating.adjustments.length) {
    add(x.adjustments, null, 'subheading');
    operating.adjustments.forEach(addLine);
  }
  if (operating.working_capital.length) {
    add(x.workingCapital, null, 'subheading');
    operating.working_capital.forEach(addLine);
  }
  add(x.netOperating, operating.total, 'total');

  add(x.investingActivities, null, 'section');
  investing.lines.forEach(addLine);
  add(x.netInvesting, investing.total, 'total');

  add(x.financingActivities, null, 'section');
  financing.lines.forEach(addLine);
  add(x.netFinancing, financing.total, 'total');

  add(x.netChange, reportData.net_change, 'grand');
  add(x.openingCash, reportData.opening_cash);
  add(x.closingCash, reportData.closing_cash, 'grand');
  return rows;
}

// Port of the ReportDocument in live-repo accounts/reports/"cash flow"/CashFlow.jsx: A4,
// landscape when there are more than three figure columns.
export function cashFlowHtml({
  reportData,
  organization,
  printedBy,
}: {
  reportData: CashFlowReport;
  organization: Organization;
  printedBy?: string;
}) {
  const { main, light, contrast } = documentColors(organization);
  const { from, to, cost_centers: costCenters } = reportData.filters;
  const periodLabels = [
    ...reportData.periods.map((period) => period.label),
    ...(reportData.periods.length > 1 ? [t.common.total] : []),
  ];
  const columns = periodLabels.length;
  // Many columns -> smaller type so they fit the page.
  const fontSize = columns > 9 ? 5.5 : columns > 5 ? 6.5 : 8;
  const reportPeriod = format(t.common.periodRange, {
    from: readableDate(from, true),
    to: readableDate(to, true),
  });

  const info = infoRow(
    [
      ...(Array.isArray(costCenters) && costCenters.length > 0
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

  const head =
    columns > 1
      ? `<tr>${th(organization, '')}${periodLabels
          .map((label) => th(organization, label, { align: 'right' }))
          .join('')}</tr>`
      : '';

  const body = pdfRows(reportData)
    .map((row) => {
      const isSection = row.type === 'section';
      const isStrong = row.type === 'total' || row.type === 'grand';
      const background = isSection ? main : isStrong ? light : '#FFFFFF';
      const color = isSection ? contrast : undefined;
      const bold = isSection || isStrong || row.type === 'subheading';
      const padding = 'padding-top:3px;padding-bottom:3px';
      const amounts = row.amounts ?? Array.from({ length: columns }, () => null);
      return `<tr>${td(row.label, {
        background,
        color,
        bold,
        style: `${padding};padding-left:${isSection || isStrong ? 4 : 12}px`,
      })}${amounts
        .map((amount) =>
          td(amount === null ? '' : cashFlowMoney(amount), {
            background,
            bold,
            align: 'right',
            color: Number(amount) < 0 && !isSection ? '#D32F2F' : color,
            style: padding,
          })
        )
        .join('')}</tr>`;
    })
    .join('');

  return posReportDocument({
    organization,
    title: x.statementTitle,
    subtitle: [x.indirectMethod, reportPeriod],
    landscape: columns > 3,
    baseFontSize: fontSize,
    body: `<div style="margin-top:10px">${info}</div>${table(
      [3, ...periodLabels.map(() => 1.4)],
      head,
      body
    )}`,
  });
}
