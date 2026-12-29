import type { CashierReportItem } from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary, format } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import {
  documentColors,
  esc,
  infoBlock,
  infoRow,
  posReportDocument,
  rowBackground,
  table,
  td,
  th,
} from '../../../pos/reports/shared/posReportHtml';

const t = dictionary.posExtra.reports.cashierReport;

// Port of the ReportDocument in live-repo accounts/reports/cashierReport/CashierReport.tsx
// (A4 portrait): per cash ledger its balances, then the incoming and outgoing transactions.
export function cashierReportHtml({
  reportData,
  organization,
  currencyCode,
  printedBy,
  from,
  to,
}: {
  reportData: CashierReportItem[];
  organization: Organization;
  currencyCode?: string;
  printedBy?: string;
  from: string;
  to: string;
}) {
  const { main } = documentColors(organization);
  const reportPeriod = format(t.periodRange, {
    from: readableDate(from, true),
    to: readableDate(to, true),
  });

  // Web formatCurrency: currency style, or the plain number when the code is not usable.
  const formatCurrency = (value: number) => {
    try {
      return value?.toLocaleString('en-US', { style: 'currency', currency: currencyCode }) || 'N/A';
    } catch {
      return value?.toLocaleString() || 'N/A';
    }
  };

  const balance = (label: string, value: number, color?: string) =>
    `<div style="flex:1;padding:2px"><div class="min" style="color:${main}">${esc(label)}</div><div class="min"${
      color ? ` style="color:${color}"` : ''
    }>${formatCurrency(value)}</div></div>`;

  const transactions = (
    title: string,
    list: CashierReportItem['incoming_transactions'],
    minHeight?: number
  ) => {
    const rows = Object.values(list ?? {});
    if (!rows.length) return '';
    const head =
      `<tr>${th(organization, title, { colspan: 4, align: 'center' })}</tr>` +
      `<tr>${th(organization, t.date)}${th(organization, t.reference)}${th(
        organization,
        t.description
      )}${th(organization, t.amount)}</tr>`;
    const body =
      rows
        .map((row, index) => {
          const background = rowBackground(organization, index);
          const reference = `${row.voucherNo}${row.reference?.trim() ? `/${row.reference}` : ''}`;
          return `<tr>${td(readableDate(row.transactionDate), { background })}${td(reference, {
            background,
          })}${td(row.description, { background })}${td(formatCurrency(row.amount), {
            background,
            align: 'right',
          })}</tr>`;
        })
        .join('') +
      `<tr>${th(organization, t.total.toUpperCase(), { colspan: 3, align: 'center' })}${th(
        organization,
        formatCurrency(rows.reduce((total, row) => total + row.amount, 0)),
        { align: 'right' }
      )}</tr>`;
    return `<div style="margin-top:15px;${minHeight ? `min-height:${minHeight}px` : ''}">${table(
      [1, 1.5, 2, 1],
      head,
      body
    )}</div>`;
  };

  const items = reportData
    .map(
      (item) => `<div style="margin-top:30px;border:0.7px solid #000">
  ${table([1], `<tr>${th(organization, item.name, { align: 'center' })}</tr>`, '')}
  <div class="row" style="margin-bottom:5px">
    ${balance(t.openingBalance, item.opening_balance)}
    ${balance(t.incomingTotal, item.incoming_total, 'green')}
    ${balance(t.outgoingTotal, item.outgoing_total, 'red')}
    ${balance(t.closingBalance, item.closing_balance, 'blue')}
  </div>
  ${transactions(t.incomingTransactions, item.incoming_transactions, 80)}
  ${transactions(t.outgoingTransactions, item.outgoing_transactions)}
</div>`
    )
    .join('');

  return posReportDocument({
    organization,
    title: t.title,
    subtitle: [reportPeriod],
    body:
      infoRow(
        [
          infoBlock(organization, t.printedBy, printedBy ?? ''),
          infoBlock(organization, t.printedOn, readableDate(undefined, true)),
        ],
        0
      ) + items,
  });
}
