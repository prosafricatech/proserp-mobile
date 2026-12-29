// Port of live-repo projectManagement/projectStatusReport/ProjectStatusReportPDF.tsx
// (@react-pdf/renderer) as landscape A4 HTML for the document viewer and expo-print. Columns:
// S/N, Project, Client, Category, Contract Value, Site Impl. %, Time Elapsed %, five amount + %
// pairs (each one two-line cell) and Outstanding Liabilities. Remarks stay off the PDF, as on web.
import type {
  ProjectStatusReport,
  ProjectStatusReportRow,
} from '../../../../api/modules/projectManagement/types';
import type { Organization } from '../../../../auth/types';
import { dictionary, format } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import {
  infoBlock,
  infoRow,
  posReportDocument,
  rowBackground,
  table,
  td,
  th,
} from '../../../pos/reports/shared/posReportHtml';
import { formatAmount as money, formatPercentage as percent } from './statusReportFormat';

const t = dictionary.projectManagement.core.projectStatusReport;

type ColumnKey = keyof typeof t.columns;
type Totals = NonNullable<ProjectStatusReport['totals']>;

// Web COLUMNS: the key (also the label key) and the flex width.
const COLUMNS: { key: ColumnKey; flex: number }[] = [
  { key: 'sn', flex: 0.4 },
  { key: 'project', flex: 2.4 },
  { key: 'client', flex: 1.3 },
  { key: 'category', flex: 1.1 },
  { key: 'contract_value', flex: 1.3 },
  { key: 'site_implementation_percentage', flex: 0.9 },
  { key: 'time_elapsed_percentage', flex: 0.9 },
  { key: 'progressive_revenue', flex: 1.4 },
  { key: 'billed_revenue', flex: 1.4 },
  { key: 'unbilled_revenue', flex: 1.4 },
  { key: 'received_payments', flex: 1.4 },
  { key: 'certified_pending_payment', flex: 1.4 },
  { key: 'outstanding_liabilities', flex: 1.3 },
];

const LEFT_ALIGNED: ColumnKey[] = ['project', 'client', 'category'];
const align = (key: ColumnKey) => (LEFT_ALIGNED.includes(key) ? 'left' : 'right');

// Web's two-line cells: the amount, then its percentage.
const amountAndPercent = (amount?: number | null, percentage?: number | null) => {
  const amountText = money(amount);
  const percentText = percent(percentage);

  return `${amountText}\n${percentText}`;
};

const cellValue = (row: ProjectStatusReportRow, key: ColumnKey): string => {
  switch (key) {
    case 'project':
      return `${row.name || ''}\n${row.projectNo || ''}`;
    case 'client':
      return row.client || '—';
    case 'category':
      return row.category || '—';
    case 'contract_value':
      return money(row.contract_value);
    case 'site_implementation_percentage':
      return percent(row.site_implementation_percentage);
    case 'time_elapsed_percentage':
      return percent(row.time_elapsed_percentage);
    case 'progressive_revenue':
      return amountAndPercent(row.progressive_revenue, row.progressive_revenue_percentage);
    case 'billed_revenue':
      return amountAndPercent(row.billed_revenue, row.billed_revenue_percentage);
    case 'unbilled_revenue':
      return amountAndPercent(row.unbilled_revenue, row.unbilled_revenue_percentage);
    case 'received_payments':
      return amountAndPercent(row.received_payments, row.received_payments_percentage);
    case 'certified_pending_payment':
      return amountAndPercent(
        row.certified_pending_payment,
        row.certified_pending_payment_percentage
      );
    case 'outstanding_liabilities':
      return money(row.outstanding_liabilities);
    default:
      return '';
  }
};

const totalValue = (totals: Totals, key: ColumnKey): string => {
  switch (key) {
    case 'contract_value':
    case 'progressive_revenue':
    case 'billed_revenue':
    case 'unbilled_revenue':
    case 'received_payments':
    case 'certified_pending_payment':
    case 'outstanding_liabilities':
      return money(totals?.[key]);
    default:
      return '';
  }
};

export function projectStatusReportHtml({
  organization,
  printedBy,
  rows,
  totals,
  asAt,
}: {
  organization: Organization;
  printedBy?: string;
  rows: ProjectStatusReportRow[];
  totals: Totals;
  asAt: string;
}) {
  // ---- Who printed it and when ----
  const info = infoRow([
    infoBlock(organization, t.printedBy, printedBy || ''),
    infoBlock(organization, t.printedOn, readableDate(undefined, true)),
  ]);

  // ---- Table: 7px headers, 6px cells; the two-line cells keep their line break ----
  const headerCells = COLUMNS.map((column) =>
    th(organization, t.columns[column.key], {
      align: align(column.key),
      style: 'font-size:7px;padding:4px',
    })
  ).join('');
  const head = `<tr>${headerCells}</tr>`;

  const body = (rows || [])
    .map((row, index) => {
      const cells = COLUMNS.map((column) => {
        const value = column.key === 'sn' ? index + 1 : cellValue(row, column.key);

        return td(value, {
          background: rowBackground(organization, index),
          align: align(column.key),
          style: 'font-size:6px;padding:2px;white-space:pre-line',
        });
      }).join('');

      return `<tr>${cells}</tr>`;
    })
    .join('');

  // The TOTAL label spans S/N, Project, Client and Category.
  const totalLabel = th(organization, t.total, {
    colspan: 4,
    style: 'font-size:8px;padding:4px',
  });
  const totalCells = COLUMNS.slice(4)
    .map((column) =>
      th(organization, totalValue(totals, column.key), {
        align: 'right',
        style: 'font-size:7px;padding:4px',
      })
    )
    .join('');
  const totalsRow = `<tr>${totalLabel}${totalCells}</tr>`;

  return posReportDocument({
    organization,
    title: t.title,
    subtitle: [format(t.asAtColon, { date: readableDate(asAt, true) })],
    body:
      info +
      table(
        COLUMNS.map((column) => column.flex),
        head,
        body + totalsRow
      ),
    landscape: true,
  });
}
