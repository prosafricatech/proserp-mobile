import dayjs from 'dayjs';
import type {
  PeriodCostCenter,
  PeriodFigures,
  PeriodFilters,
  PeriodNet,
  PeriodNode,
} from '../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../auth/types';
import { dictionary, format } from '../../../i18n';
import { readableDate } from '../../dashboard/format';
import {
  esc,
  infoBlock,
  infoRow,
  LANDSCAPE_PRINT_SIZE,
  posReportDocument,
} from '../../pos/reports/shared/posReportHtml';

// Port of live-repo accounts/reports/periodColumns.jsx: the shared Opening / Current / Closing
// layout of the Trial Balance, the Balance Sheet and Debtors/Creditors (S8).
//
// Every node (ledger, group, total) carries { opening, current, closing }, each
// { debit, credit, net: { amount, side } }. Two view switches shape what is shown:
// - netOnly: each period collapses to its single Net column;
// - closingOnly: only the Closing period is shown (no Opening / Current).
//
// This file holds the pure helpers and the PDF (HTML) table. The on-screen rows are React
// Native components in PeriodFigures.tsx (web PeriodTableHead / PeriodCells).
//
// API for the report screens:
// - pruneZeroNetTree / pruneZeroNetList, hasPeriodActivity, hasNetBalance: which nodes to show.
// - periodRanges, periodSubtitle, formatAmount, formatNet, isNegativeNet, periodCells: figures
//   and captions.
// - periodPdfTable + periodReportHtml: the A4 document (web PeriodPdfHeader / PeriodPdfRow and
//   the page each report wraps them in).

const labels = dictionary.accounts.reports.common;

// ===== Types =====
// The node / filters shapes are the API's (financialReports/types.ts); re-exported for the
// report screens.

export type { PeriodCostCenter, PeriodFigures, PeriodFilters, PeriodNet, PeriodNode };

export type PeriodKey = 'opening' | 'current' | 'closing';
export type PeriodColumnKey = 'debit' | 'credit' | 'net';

// The two view switches (web props netOnly / closingOnly, both default false).
export type PeriodView = { netOnly?: boolean; closingOnly?: boolean };

// ===== Columns =====

// Web PERIODS ([key, labelKey] pairs); the label of each key is labels[key].
export const PERIODS: PeriodKey[] = ['opening', 'current', 'closing'];

// With `closingOnly` just the Closing period is shown (no Opening / Current).
export const periodsFor = (closingOnly = false): PeriodKey[] =>
  closingOnly ? PERIODS.slice(-1) : PERIODS;

export const periodLabel = (period: PeriodKey) => labels[period];

export type PeriodSubColumn = { key: PeriodColumnKey; label: string; flex: number };

// With `netOnly` each period collapses to its single Net column. flex only matters for the PDF;
// Net is wider there because it carries the DR/CR suffix.
export const subColumns = (netOnly = false): PeriodSubColumn[] =>
  netOnly
    ? [{ key: 'net', label: labels.net, flex: 1.6 }]
    : [
        { key: 'debit', label: labels.debit, flex: 1 },
        { key: 'credit', label: labels.credit, flex: 1 },
        { key: 'net', label: labels.net, flex: 1.3 },
      ];

const groupFlex = (netOnly = false) => subColumns(netOnly).reduce((sum, { flex }) => sum + flex, 0);

const shortDate = (date?: string | null) => dayjs(date).format('DD MMM YYYY');

/** The date range each period covers, shown under its heading. */
export const periodRanges = (filters?: PeriodFilters | null): Record<PeriodKey, string> => ({
  opening: filters?.from ? format(labels.before, { date: shortDate(filters.from) }) : '–',
  current: filters?.from
    ? `${shortDate(filters.from)} – ${shortDate(filters.to)}`
    : format(labels.upTo, { date: shortDate(filters?.to) }),
  closing: format(labels.asAt, { date: shortDate(filters?.to) }),
});

// ===== Figures =====

export const formatAmount = (amount?: number | null) =>
  amount
    ? amount.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : '';

export const formatNet = (net?: PeriodNet | null) =>
  net?.amount ? `${formatAmount(net.amount)} ${net.side}` : '';

// Visibility is judged on the periods actually shown (see closingOnly).
export const hasPeriodActivity = (node: PeriodNode, closingOnly = false) =>
  periodsFor(closingOnly).some((key) => !!(node[key]?.debit || node[key]?.credit));

export const hasNetBalance = (node: PeriodNode, closingOnly = false) =>
  periodsFor(closingOnly).some((key) => !!node[key]?.net?.amount);

/**
 * Net-only view: drops nodes whose Opening, Current and Closing nets are all zero. A group stays
 * if it has a net of its own or anything non-zero beneath it (offsetting ledgers can net a group
 * to zero without being empty).
 */
export const pruneZeroNetList = <T extends PeriodNode>(nodes: T[] = [], closingOnly = false): T[] =>
  nodes.flatMap((node) => {
    const children = pruneZeroNetList(node.children, closingOnly);
    const ledgers = pruneZeroNetList(node.ledgers, closingOnly);
    return hasNetBalance(node, closingOnly) || children.length || ledgers.length
      ? [{ ...node, children, ledgers }]
      : [];
  });

/** As pruneZeroNetList, but the root itself is always kept. */
export const pruneZeroNetTree = <T extends PeriodNode>(root: T, closingOnly = false): T => ({
  ...root,
  children: pruneZeroNetList(root.children, closingOnly),
  ledgers: pruneZeroNetList(root.ledgers, closingOnly),
});

// A net on the opposite side to the account's normal side (e.g. an asset or a debtor in credit,
// a liability or a creditor in debit) is a negative balance. Nodes without a normal_side
// (report totals) are never flagged.
export const isNegativeNet = (node: PeriodNode, period: PeriodKey) =>
  Boolean(
    node.normal_side && node[period]?.net?.amount && node[period]?.net?.side !== node.normal_side
  );

export const NEGATIVE_COLOR = '#D32F2F';

export type PeriodCell = {
  period: PeriodKey;
  column: PeriodColumnKey;
  value: string;
  // Only the Net figure of a period can be negative.
  negative: boolean;
};

const periodValue = (node: PeriodNode, period: PeriodKey, column: PeriodColumnKey) =>
  column === 'net' ? formatNet(node[period]?.net) : formatAmount(node[period]?.[column]);

/** Every figure cell of a node, in column order (web periodCells). */
export const periodCells = (
  node: PeriodNode,
  { netOnly = false, closingOnly = false }: PeriodView = {}
): PeriodCell[] =>
  periodsFor(closingOnly).flatMap((period) =>
    subColumns(netOnly).map(({ key }) => ({
      period,
      column: key,
      value: periodValue(node, period, key),
      negative: key === 'net' && isNegativeNet(node, period),
    }))
  );

/** "Period: 01 Jan 2026 00:00 to 23 Oct 2026 10:00" style subtitle used by the PDFs. */
export const periodSubtitle = (filters?: PeriodFilters | null) =>
  filters?.from
    ? format(labels.periodRange, {
        from: readableDate(filters.from, true),
        to: readableDate(filters.to as string, true),
      })
    : format(labels.upToDate, { date: readableDate(filters?.to as string, true) });

// ===== PDF (HTML for expo-print) =====
// Laid out like web's react-pdf version: thin bordered cells, small type and a header that
// repeats on every page. The Net column is a little wider than Debit/Credit because it carries
// the DR/CR suffix. Column widths are explicit percentages, like web.

// A leading (text) column: the name, the serial number...
export type PeriodPdfColumn = { label: string; flex: number };

export type PeriodPdfRow = {
  // One entry per leading column; indent is the tree level (8px per level).
  cells: { text: string; indent?: number }[];
  node: PeriodNode;
  backgroundColor: string;
  bold?: boolean;
};

const HEADER_BORDER = 'border:0.5px solid #000000';
const ROW_BORDER = 'border:0.5px solid #9E9E9E';

/** The whole table: web PeriodPdfHeader followed by one PeriodPdfRow per row. */
export function periodPdfTable({
  columns,
  rows,
  filters,
  mainColor,
  contrastText,
  netOnly = false,
  closingOnly = false,
}: {
  columns: PeriodPdfColumn[];
  rows: PeriodPdfRow[];
  filters?: PeriodFilters | null;
  mainColor: string;
  contrastText: string;
} & PeriodView) {
  const periods = periodsFor(closingOnly);
  const subs = subColumns(netOnly);
  const ranges = periodRanges(filters);
  const total =
    columns.reduce((sum, { flex }) => sum + flex, 0) + periods.length * groupFlex(netOnly);
  const pct = (flex: number) => `${(flex / total) * 100}%`;

  const colgroup = [
    ...columns.map(({ flex }) => flex),
    ...periods.flatMap(() => subs.map(({ flex }) => flex)),
  ]
    .map((flex) => `<col style="width:${pct(flex)}" />`)
    .join('');

  const headCell = (content: string, attributes = '', align = 'left') =>
    `<th ${attributes} style="${HEADER_BORDER};background:${mainColor};color:${contrastText};` +
    `font-weight:bold;font-size:7px;padding:3px;vertical-align:middle;text-align:${align}">${content}</th>`;

  const headingRow =
    columns.map(({ label }) => headCell(esc(label), netOnly ? '' : 'rowspan="2"')).join('') +
    periods
      .map((period) =>
        headCell(
          // Closing-only: the "as at" date alone heads the column.
          `${closingOnly ? '' : `<div>${esc(periodLabel(period))}</div>`}` +
            `<div style="font-weight:normal;font-size:5.5px">${esc(ranges[period])}</div>`,
          `colspan="${subs.length}"`,
          'center'
        )
      )
      .join('');

  // Net-only has a single sub-column per period, so its "Net" label row adds nothing.
  const subRow = netOnly
    ? ''
    : `<tr>${periods
        .flatMap(() => subs.map(({ label }) => headCell(esc(label), '', 'right')))
        .join('')}</tr>`;

  const body = rows
    .map(({ cells, node, backgroundColor, bold }) => {
      const cellStyle = `${ROW_BORDER};background:${backgroundColor};font-size:6.5px;padding:3px;vertical-align:middle;${
        bold ? 'font-weight:bold;' : ''
      }`;
      const leading = cells
        .map(
          ({ text, indent = 0 }) =>
            `<td style="${cellStyle}"><div style="padding-left:${indent * 8}px">${esc(text)}</div></td>`
        )
        .join('');
      const figures = periodCells(node, { netOnly, closingOnly })
        .map(
          ({ value, negative }) =>
            `<td style="${cellStyle}text-align:right${negative ? `;color:${NEGATIVE_COLOR}` : ''}">${esc(value)}</td>`
        )
        .join('');
      return `<tr>${leading}${figures}</tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;border-spacing:0;table-layout:fixed">
  <colgroup>${colgroup}</colgroup>
  <thead><tr>${headingRow}</tr>${subRow}</thead>
  <tbody>${body}</tbody>
</table>`;
}

/**
 * The A4 page the period reports share: logo, title and period subtitle, then Cost Centers (when
 * the report has any), Printed By and Printed On, then the table. Landscape unless closingOnly.
 */
export function periodReportHtml({
  organization,
  title,
  filters,
  printedBy,
  costCenters,
  closingOnly = false,
  table,
}: {
  organization: Organization;
  title: string;
  filters?: PeriodFilters | null;
  printedBy?: string;
  // Omit for reports that never list them (the Balance Sheet).
  costCenters?: PeriodCostCenter[] | null;
  closingOnly?: boolean;
  table: string;
}) {
  const info = infoRow(
    [
      ...(costCenters?.length
        ? [
            infoBlock(
              organization,
              labels.costCenters,
              costCenters.map((costCenter) => costCenter.name).join(', '),
              2
            ),
          ]
        : []),
      infoBlock(organization, labels.printedBy, printedBy ?? ''),
      infoBlock(organization, labels.printedOn, readableDate(undefined, true)),
    ],
    10
  );

  return posReportDocument({
    organization,
    title,
    subtitle: [periodSubtitle(filters)],
    landscape: !closingOnly,
    body: `<div style="margin-top:10px">${info}</div>${table}`,
  });
}

// DocumentViewer printSize of the period reports: A4 landscape unless closingOnly (portrait).
export const periodPrintSize = (closingOnly = false) =>
  closingOnly ? undefined : LANDSCAPE_PRINT_SIZE;
