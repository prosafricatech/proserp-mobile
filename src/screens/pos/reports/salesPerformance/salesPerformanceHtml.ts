import dayjs from 'dayjs';
import type {
  SalesPerformanceGroupBy,
  SalesPerformanceRow,
} from '../../../../api/modules/pos/reports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary, format } from '../../../../i18n';
import { fixed2, quantityWithUnit } from '../shared/amounts';
import { posReportDocument, table, td, th } from '../shared/posReportHtml';

const t = dictionary.pos.reports.salesPerformance;

// Port of live-repo pos/reports/salesPerformance/SalesPerformancePDF.tsx (A4 landscape). The fuel
// voucher line is hardcoded English on web too.
export function salesPerformanceHtml({
  organization,
  rows,
  groupBy,
  includesFuelVouchers,
  from,
  to,
  baseCurrencyCode,
}: {
  organization: Organization;
  rows: SalesPerformanceRow[];
  groupBy: SalesPerformanceGroupBy;
  includesFuelVouchers: boolean;
  from: string;
  to: string;
  baseCurrencyCode: string;
}) {
  const labelColumn = groupBy === 'sales_person' ? t.salesPerson : t.customer;
  const totalTransactions = rows.reduce((sum, row) => sum + (row.transaction_count || 0), 0);
  const totalOrdered = rows.reduce((sum, row) => sum + (row.amount_ordered || 0), 0);
  const totalCollected = rows.reduce((sum, row) => sum + (row.amount_collected || 0), 0);

  const head = `<tr>${th(organization, t.rank)}${th(organization, labelColumn)}${th(
    organization,
    t.transactions,
    { align: 'right' }
  )}${th(organization, t.amountOrdered, { align: 'right' })}${th(organization, t.amountCollected, {
    align: 'right',
  })}</tr>`;

  const product = 'font-size:8px;color:#555555';
  const body = rows
    .map((row, index) => {
      const background = index % 2 === 0 ? '#FFFFFF' : '#f0f0f0';
      const rowHtml = `<tr>${td(index + 1, { background })}${td(row.label, {
        background,
        bold: true,
      })}${td(row.transaction_count, { background, align: 'right' })}${td(
        fixed2(row.amount_ordered),
        { background, align: 'right' }
      )}${td(fixed2(row.amount_collected), { background, align: 'right' })}</tr>`;
      const products = (row.products || [])
        .map(
          (item) =>
            `<tr>${td('', { background })}${td(
              `${item.product_name} (${t.qty}: ${quantityWithUnit(item.quantity, item.unit_symbol)})`,
              { background, style: `${product};padding-left:12px` }
            )}${td('', { background })}${td(fixed2(item.amount_ordered), {
              background,
              align: 'right',
              style: product,
            })}${td(`${t.disp}: ${fixed2(item.amount_dispatched)}`, {
              background,
              align: 'right',
              style: product,
            })}</tr>`
        )
        .join('');
      return rowHtml + products;
    })
    .join('');

  const total = { background: '#d5d5d5', bold: true, align: 'right' as const };
  const totalRow = `<tr>${td('', { background: '#d5d5d5' })}${td(t.total, {
    background: '#d5d5d5',
    bold: true,
  })}${td(totalTransactions.toLocaleString('en-US'), total)}${td(fixed2(totalOrdered), total)}${td(
    fixed2(totalCollected),
    total
  )}</tr>`;

  return posReportDocument({
    organization,
    title: t.titleCaps,
    subtitle: [
      `${dayjs(from).format('DD MMM YYYY HH:mm')} ${t.to} ${dayjs(to).format('DD MMM YYYY HH:mm')}`,
      baseCurrencyCode ? format(t.amountsInBase, { currency: baseCurrencyCode }) : '',
      includesFuelVouchers
        ? 'Fuel vouchers included. Collections on them are not tracked, so Amount Collected excludes them.'
        : '',
    ].filter(Boolean),
    landscape: true,
    withFooter: true,
    body: `<div style="margin-top:10px">${table([0.6, 2.6, 1.2, 1.6, 1.6], head, body + totalRow)}</div>`,
  });
}
