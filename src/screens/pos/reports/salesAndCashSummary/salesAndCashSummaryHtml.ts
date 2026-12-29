import type {
  NamedAmount,
  SalesAndCashSummaryData,
} from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary, format } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { fixed2 } from '../shared/amounts';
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
} from '../shared/posReportHtml';

const t = dictionary.pos.reports.salesAndCashSummary;

const sum = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + (value(item) || 0), 0);

// Port of the ReportDocument in live-repo pos/reports/salesAndCashSummary/SalesAndCashSummary.tsx
// (A4 portrait).
export function salesAndCashSummaryHtml({
  reportData,
  organization,
  printedBy,
  from,
  to,
  costCenters,
  separateCreditSales,
}: {
  reportData: SalesAndCashSummaryData;
  organization: Organization;
  printedBy?: string;
  from: string;
  to: string;
  // The picked cost centers, or all of the user's when none is picked.
  costCenters: { name: string }[];
  separateCreditSales: boolean;
}) {
  const { main, contrast } = documentColors(organization);
  const reportPeriod = format(t.periodRange, {
    from: readableDate(from, true),
    to: readableDate(to, true),
  });
  const titleRow = (title: string, colspan: number) =>
    `<tr>${th(organization, title, { colspan, align: 'center', style: 'font-size:10px' })}</tr>`;
  const totalCell = (
    text: string,
    options: { align?: 'right' | 'center'; colspan?: number } = {}
  ) => td(text, { background: main, color: contrast, ...options });

  // A name | amount table with its Total row.
  const amountTable = (title: string, items: NamedAmount[], marginTop = 10) =>
    `<div style="margin-top:${marginTop}px;min-height:50px">${table(
      [0.7, 0.3],
      titleRow(title, 2),
      items
        .map((item, index) => {
          const background = rowBackground(organization, index);
          return `<tr>${td(item.name, { background })}${td(fixed2(item.amount), {
            background,
            align: 'right',
          })}</tr>`;
        })
        .join('') +
        `<tr>${totalCell(t.total)}${totalCell(fixed2(sum(items, (item) => item.amount)), {
          align: 'right',
        })}</tr>`
    )}</div>`;

  const sales = `<div class="row" style="margin-top:10px;justify-content:flex-end">
  <div style="width:50%">
    <div class="row" style="justify-content:space-between;padding-top:2px">
      <span class="mid" style="color:${main}">${esc(t.sales)}</span>
      <span class="mid">${fixed2(reportData.revenue)}</span>
    </div>
    ${
      reportData.collection_distribution.length > 0
        ? amountTable(t.paymentsCollected, reportData.collection_distribution, 0)
        : ''
    }
  </div>
</div>`;

  const creditSalesSummary = reportData.credit_sales_summary || [];
  const credits = separateCreditSales
    ? (reportData.credit_sales.length > 0
        ? amountTable(t.creditSales, reportData.credit_sales)
        : '') +
      ((reportData.payments_received?.length ?? 0) > 0
        ? amountTable(t.paymentsReceived, reportData.payments_received)
        : '')
    : creditSalesSummary.length > 0
      ? `<div style="margin-top:10px;min-height:70px">${table(
          [0.1, 0.3, 0.2, 0.2, 0.2],
          titleRow(t.creditsAndReceivedPayments, 5) +
            `<tr>${th(organization, t.sn)}${th(organization, t.client)}${th(
              organization,
              t.purchase,
              {
                align: 'right',
              }
            )}${th(organization, t.payment, { align: 'right' })}${th(organization, t.balance, {
              align: 'right',
            })}</tr>`,
          creditSalesSummary
            .map((item, index) => {
              const background = rowBackground(organization, index);
              const right = { background, align: 'right' as const };
              return `<tr>${td(index + 1, { background })}${td(item.name, { background })}${td(
                item.debit_amount ? fixed2(item.debit_amount) : '-',
                right
              )}${td(item.credit_amount ? fixed2(item.credit_amount) : '-', right)}${td(
                fixed2(item.balance),
                right
              )}</tr>`;
            })
            .join('') +
            `<tr>${totalCell(t.total, { colspan: 2, align: 'center' })}${totalCell(
              fixed2(sum(creditSalesSummary, (item) => item.debit_amount)),
              { align: 'right' }
            )}${totalCell(fixed2(sum(creditSalesSummary, (item) => item.credit_amount)), {
              align: 'right',
            })}${totalCell(fixed2(sum(creditSalesSummary, (item) => item.balance)), {
              align: 'right',
            })}</tr>`
        )}</div>`
      : '';

  const fuelVouchers =
    (reportData.non_collectible_fuel_vouchers?.length ?? 0) > 0
      ? amountTable(t.nonCollectibleFuelVouchers, reportData.non_collectible_fuel_vouchers ?? [])
      : '';

  const payments =
    reportData.payments.length > 0
      ? `<div style="margin-top:30px;min-height:70px">${table(
          [0.1, 0.4, 0.25, 0.25],
          titleRow(t.payments, 4) +
            `<tr>${th(organization, t.sn)}${th(organization, t.name)}${th(
              organization,
              t.paidFrom
            )}${th(organization, t.amount, { align: 'right' })}</tr>`,
          reportData.payments
            .map((payment, index) => {
              const background = rowBackground(organization, index);
              return `<tr>${td(index + 1, { background })}${td(payment.paid, { background })}${td(
                payment.from,
                { background }
              )}${td(fixed2(payment.amount), { background, align: 'right' })}</tr>`;
            })
            .join('') +
            `<tr>${totalCell(t.total, { colspan: 3, align: 'center' })}${totalCell(
              fixed2(sum(reportData.payments, (payment) => payment.amount)),
              { align: 'right' }
            )}</tr>`
        )}</div>`
      : '';

  const info = infoRow(
    [
      costCenters.length > 0
        ? infoBlock(organization, t.costCenters, costCenters.map((cc) => cc.name).join(', '))
        : '',
      infoBlock(organization, t.printedBy, printedBy ?? ''),
      infoBlock(organization, t.printedOn, readableDate(undefined, true)),
    ].filter(Boolean),
    0
  );

  return posReportDocument({
    organization,
    title: t.title,
    subtitle: [reportPeriod],
    body: info + sales + credits + fuelVouchers + payments,
  });
}
