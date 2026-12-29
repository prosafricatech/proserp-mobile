// Port of live-repo fuelStation/reports/FuelVouchersReport/FuelVouchersReportPDF.tsx: A4 landscape,
// the logo, the station / client or expense / period the report was run for, then the vouchers in
// rows alternating white and the organization's light colour, and the TOTAL row. Web's column
// widths add up to more than the page; mobile keeps their proportions within it.

import dayjs from 'dayjs';
import type { FuelVouchersReportRow } from '../../../../api/modules/fuelStations/types';
import type { Organization } from '../../../../auth/types';
import { documentColors, esc } from '../../../../components/documents/documentHtml';
import { dictionary } from '../../../../i18n';
import { logoHtml, reportDocument } from '../shared/fuelReportHtml';
import {
  amountOf,
  fuelVouchersTotals,
  optionalFigure,
  runningBalances,
  showsReceiptColumns,
  showsStakeholderColumn,
  stakeholderColumnLabel,
  stakeholderOf,
  subjectLine,
  type FuelVouchersFilters,
} from './fuelVouchersLayout';

const t = dictionary.fuelStations.reports.fuelVouchers;

export const FUEL_VOUCHERS_PAGE = 'a4Landscape' as const;

type Column = {
  label: string;
  width: number;
  number?: boolean;
  value: (row: FuelVouchersReportRow, index: number) => string;
};

export function fuelVouchersReportHtml({
  reportData,
  organization,
  filters,
}: {
  reportData: FuelVouchersReportRow[];
  organization: Organization;
  filters: FuelVouchersFilters;
}) {
  const { main, light, contrast } = documentColors(organization);
  const stakeholderColumn = showsStakeholderColumn(filters);
  const receipts = showsReceiptColumns(filters);
  const balances = runningBalances(reportData);
  const { totalLts, totalAmount } = fuelVouchersTotals(reportData);

  const columns: Column[] = [
    {
      label: t.date,
      width: receipts ? 7 : 13,
      value: (row) => dayjs(row.transaction_date).format('DD-MM-YYYY'),
    },
    { label: t.voucherNo, width: receipts ? 9 : 17, value: (row) => row.voucherNo ?? '' },
    ...(stakeholderColumn
      ? [
          {
            label: stakeholderColumnLabel(filters),
            width: receipts ? 12 : 22,
            value: (row: FuelVouchersReportRow) => stakeholderOf(row),
          },
        ]
      : []),
    { label: t.reference, width: 11, value: (row) => row.reference || '' },
    { label: t.product, width: receipts ? 17 : 16, value: (row) => row.product?.name ?? '' },
    {
      label: t.narration,
      width: stakeholderColumn ? 21 : receipts ? 17 : 16,
      value: (row) => row.narration ?? '',
    },
    {
      label: t.lts,
      width: receipts ? 5 : 7,
      number: true,
      value: (row) => optionalFigure(row.quantity),
    },
    { label: t.price, width: 9, number: true, value: (row) => optionalFigure(row.price) },
    {
      label: receipts ? t.debit : t.amount,
      width: 11,
      number: true,
      value: (row) => optionalFigure(amountOf(row, filters)),
    },
    ...(receipts
      ? [
          {
            label: t.credit,
            width: 10,
            number: true,
            value: (row: FuelVouchersReportRow) => optionalFigure(row.credit),
          },
          {
            label: t.runningBalance,
            width: 14,
            number: true,
            value: (_row: FuelVouchersReportRow, index: number) => optionalFigure(balances[index]),
          },
        ]
      : []),
  ];
  const widthSum = columns.reduce((sum, column) => sum + column.width, 0);

  const colgroup = `<colgroup>${columns
    .map((column) => `<col style="width:${(column.width / widthSum) * 100}%" />`)
    .join('')}</colgroup>`;
  const heading = `<tr>${columns
    .map((column) => `<th class="${column.number ? 'num' : ''}">${esc(column.label)}</th>`)
    .join('')}</tr>`;
  const rows = reportData
    .map(
      (row, index) =>
        `<tr style="background:${index % 2 === 0 ? '#FFFFFF' : light}">${columns
          .map(
            (column) =>
              `<td class="${column.number ? 'num' : ''}">${esc(column.value(row, index))}</td>`
          )
          .join('')}</tr>`
    )
    .join('');

  // TOTAL over the columns before Lts, then the litres, the price left empty and the amount.
  const leading = stakeholderColumn ? 6 : 5;
  const totals =
    reportData.length > 0
      ? `<tr class="total"><td colspan="${leading}">${esc(t.totalCaps)}</td>
      <td class="num">${optionalFigure(totalLts)}</td><td></td>
      <td class="num">${optionalFigure(totalAmount)}</td>
      ${receipts ? '<td></td><td></td>' : ''}</tr>`
      : '';

  // The filters: a row of labels in the main colour over a row of values.
  const subject = subjectLine(filters, reportData);
  const infos: [string, string][] = [
    ...(filters.stationName ? [[t.stationName, filters.stationName] as [string, string]] : []),
    ...(subject ? [subject] : []),
    ...(filters.from && filters.to
      ? [[t.dateRange, `${filters.from} - ${filters.to}`] as [string, string]]
      : []),
  ];
  const infoTable = `<table class="infos" style="width:${receipts ? 89 : 76}%">
    <tr>${infos.map(([label]) => `<td class="major" style="color:${main}">${esc(label)}</td>`).join('')}</tr>
    <tr>${infos.map(([, value]) => `<td class="major">${esc(value)}</td>`).join('')}</tr>
  </table>`;

  return reportDocument({
    organization,
    title: `${t.title} | ${organization.name}`,
    page: FUEL_VOUCHERS_PAGE,
    css: `
  th { background: ${main}; color: ${contrast}; }
  .infos { table-layout: auto; margin-bottom: 8px; }
  .infos td { font-size: 12px; padding: 3px; }
  .total td { background: ${main}; color: ${contrast}; }
  .vouchers { margin-bottom: 12px; }`,
    body: `<div class="row" style="margin-bottom:20px">
    <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${logoHtml(organization)}</div>
  </div>
  ${infoTable}
  <table class="vouchers">${colgroup}<thead>${heading}</thead><tbody>${rows}${totals}</tbody></table>`,
  });
}
