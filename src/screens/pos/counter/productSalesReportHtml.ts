import dayjs from 'dayjs';
import type {
  ProductSalesReportData,
  ProductSalesReportRow,
  ProductSalesReportTotals,
} from '../../../api/modules/pos/reports/types';
import type { Organization } from '../../../auth/types';
import { negligibleFixed2, roundTo2 } from '../reports/shared/amounts';
import { posReportDocument, table, td, th } from '../reports/shared/posReportHtml';

// Helpers shared by ProductSalesReportDialog and its PDF (web keeps a copy in each file).

// Quantities round to 2 decimals so ordered less dispatched never shows -0.
export const formatQuantity = (value: number, unitSymbol?: string | null) =>
  `${roundTo2(value).toLocaleString('en-US', { maximumFractionDigits: 2 })}${
    unitSymbol ? ` ${unitSymbol}` : ''
  }`;

export const totalQuantity = (value: number) =>
  roundTo2(value).toLocaleString('en-US', { maximumFractionDigits: 2 });

// Price gets its own column; any other grouping reads "Product · value · value" in the order
// chosen.
export const rowLabel = (row: ProductSalesReportRow) => {
  const others = Object.entries(row.groups || {}).filter(([key]) => key !== 'price');
  return others.length
    ? `${row.product_name} · ${others.map(([, value]) => String(value)).join(' · ')}`
    : row.product_name;
};

export const rowPrice = (row: ProductSalesReportRow) =>
  row.groups && row.groups.price != null ? Number(row.groups.price) : null;

export const rowKey = (row: ProductSalesReportRow) =>
  `${row.product_id}-${row.groups ? JSON.stringify(row.groups) : ''}`;

// Port of live-repo pos/counter/ProductSalesReportPDF.tsx (A4 landscape). Its labels are
// hardcoded English on web too.
export function productSalesReportHtml({
  organization,
  rows,
  totals,
  collectionDistribution,
  from,
  to,
  baseCurrencyCode,
}: {
  organization: Organization;
  rows: ProductSalesReportRow[];
  totals: ProductSalesReportTotals;
  collectionDistribution: NonNullable<ProductSalesReportData['collection_distribution']>;
  from: string;
  to: string;
  baseCurrencyCode: string;
}) {
  const showPrice = rows.some((row) => rowPrice(row) !== null);
  const right = (label: string) => th(organization, label, { align: 'right' });
  const head = `<tr>${th(organization, 'Product')}${showPrice ? right('Price') : ''}${[
    'Qty Ordered',
    'Qty Dispatched',
    'Qty Undispatched',
    'Amount Ordered',
    'Amount Dispatched',
    'Amount Undispatched',
    'Payment Received',
  ]
    .map(right)
    .join('')}</tr>`;

  const body = rows
    .map((row, index) => {
      const background = index % 2 === 0 ? '#FFFFFF' : '#f0f0f0';
      const cell = (text: string) => td(text, { background, align: 'right' });
      const price = rowPrice(row);
      return `<tr>${td(rowLabel(row), { background })}${
        showPrice ? cell(price !== null ? negligibleFixed2(price) : '') : ''
      }${cell(formatQuantity(row.quantity_ordered, row.unit_symbol))}${cell(
        formatQuantity(row.quantity_dispatched, row.unit_symbol)
      )}${cell(formatQuantity(row.quantity_ordered - row.quantity_dispatched, row.unit_symbol))}${cell(
        negligibleFixed2(row.amount_ordered)
      )}${cell(negligibleFixed2(row.amount_dispatched))}${cell(
        negligibleFixed2(row.amount_ordered - row.amount_dispatched)
      )}${cell(negligibleFixed2(row.payment_received))}</tr>`;
    })
    .join('');

  const totalCell = (text: string, align: 'left' | 'right' = 'right') =>
    td(text, { background: '#d5d5d5', bold: true, align });
  const totalRow = `<tr>${totalCell('Total', 'left')}${showPrice ? totalCell('') : ''}${totalCell(
    totalQuantity(totals.quantity_ordered)
  )}${totalCell(totalQuantity(totals.quantity_dispatched))}${totalCell(
    totalQuantity(totals.quantity_ordered - totals.quantity_dispatched)
  )}${totalCell(negligibleFixed2(totals.amount_ordered))}${totalCell(
    negligibleFixed2(totals.amount_dispatched)
  )}${totalCell(negligibleFixed2(totals.amount_ordered - totals.amount_dispatched))}${totalCell(
    negligibleFixed2(totals.payment_received)
  )}</tr>`;

  const distribution = collectionDistribution.length
    ? `<div style="margin-top:15px">${table(
        [1.5, 1],
        `<tr>${th(organization, 'Collection Distribution')}${th(organization, ' ', {
          align: 'right',
        })}</tr>`,
        collectionDistribution
          .map((cd, index) => {
            const background = index % 2 === 0 ? '#FFFFFF' : '#f0f0f0';
            return `<tr>${td(cd.name, { background })}${td(negligibleFixed2(cd.amount), {
              background,
              align: 'right',
            })}</tr>`;
          })
          .join('') +
          `<tr>${totalCell('Total', 'left')}${totalCell(
            negligibleFixed2(collectionDistribution.reduce((sum, cd) => sum + (cd.amount || 0), 0))
          )}</tr>`,
        { width: '260px' }
      )}</div>`
    : '';

  return posReportDocument({
    organization,
    title: 'PRODUCT SALES REPORT',
    subtitle: [
      `${dayjs(from).format('DD MMM YYYY HH:mm')} to ${dayjs(to).format('DD MMM YYYY HH:mm')}`,
      `Amounts in base currency (${baseCurrencyCode})`,
    ],
    landscape: true,
    withFooter: true,
    body: `<div style="margin-top:10px">${table(
      [2.5, ...(showPrice ? [1.2] : []), 1.4, 1.4, 1.4, 1.6, 1.6, 1.6, 1.6],
      head,
      body + totalRow
    )}</div>${distribution}`,
  });
}
