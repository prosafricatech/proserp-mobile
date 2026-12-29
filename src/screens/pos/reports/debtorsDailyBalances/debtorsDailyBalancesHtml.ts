import dayjs from 'dayjs';
import type { DebtorsDailyBalancesReport } from '../../../../api/modules/pos/reports/types';
import type { Organization } from '../../../../auth/types';
import { negligibleFixed2, zeroIfNegligible } from '../shared/amounts';
import { esc, posReportDocument, table, td, th } from '../shared/posReportHtml';

// Latest day less the oldest day shown.
export const changeOf = (balances: number[]) =>
  zeroIfNegligible(zeroIfNegligible(balances[0]) - zeroIfNegligible(balances[balances.length - 1]));

// Port of live-repo pos/reports/debtorsDailyBalances/DebtorsDailyBalancesPDF.tsx (A4 landscape).
// Its labels are hardcoded English on web too.
export function debtorsDailyBalancesHtml({
  organization,
  report,
  baseCurrencyCode,
  printedBy,
}: {
  organization: Organization;
  report: DebtorsDailyBalancesReport;
  baseCurrencyCode: string;
  printedBy?: string;
}) {
  const days = report.days;
  // Many days make for narrow columns, so the type shrinks to keep every day on the page.
  const fontSize = days.length <= 7 ? undefined : days.length <= 14 ? 7 : days.length <= 21 ? 6 : 5;
  const size = fontSize ? `font-size:${fontSize}px` : '';
  const hasCredit = (report.totals_credit || []).some((v) => Math.abs(v) > 0.05);

  const numberCells = (values: number[], options: { background: string; bold?: boolean }) =>
    [...values.map(negligibleFixed2), negligibleFixed2(changeOf(values))]
      .map((text) => td(text, { ...options, align: 'right', style: size }))
      .join('');

  const totalRow = (label: string, values: number[]) =>
    `<tr>${td(label, { background: '#d5d5d5', bold: true, style: size })}${numberCells(values, {
      background: '#d5d5d5',
      bold: true,
    })}</tr>`;

  const head = `<tr>${th(organization, 'Customer', { style: size })}${days
    .map((day, i) =>
      th(organization, `${i === 0 ? 'Latest ' : ''}${dayjs(day.date).format('DD MMM')}`, {
        align: 'right',
        style: size,
      })
    )
    .join('')}${th(organization, 'Change', { align: 'right', style: size })}</tr>`;

  const body =
    report.rows
      .map((row, index) => {
        const background = index % 2 === 0 ? '#FFFFFF' : '#f0f0f0';
        return `<tr>${td(row.name, { background, style: size })}${numberCells(row.balances, {
          background,
        })}</tr>`;
      })
      .join('') +
    (hasCredit ? totalRow('Total owed', report.totals_owed || []) : '') +
    (hasCredit
      ? totalRow('Customers in credit (overpaid / prepaid)', report.totals_credit || [])
      : '') +
    totalRow(hasCredit ? 'Net total' : 'Total', report.totals);

  return posReportDocument({
    organization,
    title: 'DEBTORS DAILY BALANCES',
    subtitle: [
      `As at ${dayjs(report.filters.as_at).format('DD MMM YYYY')}`,
      `${report.filters.sales_only === false ? 'Full receivable balance' : 'Sales-related balances only'} | Amounts in base currency (${baseCurrencyCode})`,
    ],
    landscape: true,
    withFooter: true,
    body: `<div style="margin-top:10px">${table(
      [2.6, ...days.map(() => 1.4), 1.4],
      head,
      body
    )}</div><div class="min" style="margin-top:8px">Change is the latest day less the oldest day shown.${
      printedBy ? ` Printed by ${esc(printedBy)}.` : ''
    }</div>`,
  });
}
