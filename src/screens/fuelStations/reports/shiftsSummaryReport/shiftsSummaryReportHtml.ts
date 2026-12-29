// Port of live-repo fuelStation/reports/shiftsSummaryReport/ShiftsSummaryReportPDF.tsx: A4
// landscape, the logo with the title and period, Printed By / Printed On, then the fuel sold per
// station and product, the cash and credit per station and each shift, each table under its
// title bar and only when it has rows.

import type { ShiftsSummaryReport } from '../../../../api/modules/fuelStations/types';
import type { Organization } from '../../../../auth/types';
import { documentColors, esc } from '../../../../components/documents/documentHtml';
import { dictionary, format } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { logoHtml, reportDocument } from '../shared/fuelReportHtml';
import { fixed2 } from '../shared/reportHelpers';
import {
  balanceStatusLabel,
  cashCreditTotals,
  pivotFuelSold,
  shiftDetailTotals,
} from './shiftsSummaryData';

const t = dictionary.fuelStations.reports.shiftsSummary;

export const SHIFTS_SUMMARY_PAGE = 'a4Landscape' as const;

/** Web shortOverColor: no colour within a cent, red below, green above. */
const shortOverColor = (value: number) =>
  Math.abs(value) < 0.01 ? undefined : value < 0 ? '#c62828' : '#2e7d32';

export function shiftsSummaryReportHtml({
  reportData,
  organization,
  userName,
  from,
  to,
}: {
  reportData: ShiftsSummaryReport;
  organization: Organization;
  userName: string;
  from: string;
  to: string;
}) {
  const { main, light, contrast } = documentColors(organization);
  const period = format(t.periodRange, {
    from: readableDate(from, true),
    to: readableDate(to, true),
  });

  const fuelSold = reportData.fuel_sold_by_product || [];
  const cashCredit = reportData.cash_credit_summary || [];
  const shifts = reportData.shift_detail || [];

  const shade = (index: number) => `background:${index % 2 === 0 ? '#FFFFFF' : light}`;
  const colgroup = (widths: number[]) =>
    `<colgroup>${widths.map((width) => `<col style="width:${width * 100}%" />`).join('')}</colgroup>`;
  const titleBar = (title: string, span: number) =>
    `<tr><th class="bar" colspan="${span}">${esc(title)}</th></tr>`;
  const num = (value: string, style = '') => `<td class="num" style="${style}">${esc(value)}</td>`;
  const coloured = (value: number) => {
    const color = shortOverColor(value);
    return color ? `color:${color};font-weight:bold` : 'font-weight:bold';
  };

  // ===== Fuel sold by product =====
  // The station and total take 18% and 12%; each product's Qty / Price / Amount share the rest.
  const { products, stations, pivot, productTotals, stationTotal, grandTotal } =
    pivotFuelSold(fuelSold);
  const perProduct = products.length > 0 ? 0.7 / products.length : 0;
  const fuelWidths = [
    0.18,
    ...products.flatMap(() => [perProduct * 0.34, perProduct * 0.28, perProduct * 0.38]),
    0.12,
  ];
  const fuelSoldTable =
    fuelSold.length > 0
      ? `<table>${colgroup(fuelWidths)}<thead>
      ${titleBar(t.fuelSoldByProduct, fuelWidths.length)}
      <tr><th></th>${products
        .map((product) => `<th colspan="3" class="center">${esc(product.product_name)}</th>`)
        .join('')}<th></th></tr>
      <tr><th>${esc(t.station)}</th>${products
        .map(
          (product) =>
            `<th class="num">${esc(`${t.qty} (${product.unit_symbol})`)}</th><th class="num">${esc(
              t.price
            )}</th><th class="num">${esc(t.amount)}</th>`
        )
        .join('')}<th class="num">${esc(t.total)}</th></tr>
    </thead><tbody>
      ${stations
        .map((station, index) => {
          const cells = products
            .map((product) => {
              const cell = pivot[station.station_id]?.[product.product_id];
              return cell
                ? num(fixed2(cell.quantity), shade(index)) +
                    num(fixed2(cell.avg_price), shade(index)) +
                    num(fixed2(cell.value), shade(index))
                : num('-', shade(index)).repeat(3);
            })
            .join('');
          return `<tr><td style="${shade(index)}">${esc(station.station_name)}</td>${cells}${num(
            fixed2(stationTotal(station.station_id)),
            shade(index)
          )}</tr>`;
        })
        .join('')}
      <tr class="total"><td>${esc(t.total)}</td>${products
        .map(
          (product) =>
            `${num(fixed2(productTotals[product.product_id].quantity))}<td></td>${num(
              fixed2(productTotals[product.product_id].value)
            )}`
        )
        .join('')}${num(fixed2(grandTotal))}</tr>
    </tbody></table>`
      : '';

  // ===== Cash & credit =====
  const cashTotals = cashCreditTotals(cashCredit);
  const cashTable =
    cashCredit.length > 0
      ? `<table>${colgroup([0.15, 0.06, 0.11, 0.11, 0.11, 0.11, 0.11, 0.1, 0.14])}<thead>
      ${titleBar(t.cashCreditSummary, 9)}
      <tr><th>${esc(t.station)}</th>${[
        t.shifts,
        t.fuelValue,
        t.fuelVouchers,
        t.cashless,
        t.cashExpected,
        t.cashCollected,
        t.shortOver,
        t.paymentsReceived,
      ]
        .map((label) => `<th class="num">${esc(label)}</th>`)
        .join('')}</tr>
    </thead><tbody>
      ${cashCredit
        .map(
          (row, index) =>
            `<tr><td style="${shade(index)}">${esc(row.station_name)}</td>${[
              String(row.shifts),
              fixed2(row.total_fuel_value),
              fixed2(row.credit_sales),
              fixed2(row.mpesa_bank_collected),
              fixed2(row.cash_expected),
              fixed2(row.cash_collected),
            ]
              .map((value) => num(value, shade(index)))
              .join('')}${num(
              fixed2(row.short_over),
              `${shade(index)};${coloured(row.short_over)}`
            )}${num(fixed2(row.payments_received), shade(index))}</tr>`
        )
        .join('')}
      <tr class="total"><td colspan="2" class="center">${esc(t.total)}</td>${[
        cashTotals.total_fuel_value,
        cashTotals.credit_sales,
        cashTotals.mpesa_bank_collected,
        cashTotals.cash_expected,
        cashTotals.cash_collected,
      ]
        .map((value) => num(fixed2(value)))
        .join('')}${num(fixed2(cashTotals.short_over), coloured(cashTotals.short_over))}${num(
        fixed2(cashTotals.payments_received)
      )}</tr>
    </tbody></table>`
      : '';

  // ===== Shift detail =====
  const shiftTotals = shiftDetailTotals(shifts);
  const shiftTable =
    shifts.length > 0
      ? `<table>${colgroup([0.1, 0.11, 0.17, 0.06, 0.1, 0.1, 0.1, 0.1, 0.08, 0.08])}<thead>
      ${titleBar(t.shiftDetail, 10)}
      <tr><th>${esc(t.shiftNo)}</th><th>${esc(t.station)}</th><th>${esc(t.shift)}</th>${[
        t.cashiers,
        t.fuelValue,
        t.fuelVouchers,
        t.cashExpected,
        t.cashCollected,
        t.shortOver,
      ]
        .map((label) => `<th class="num">${esc(label)}</th>`)
        .join('')}<th class="center">${esc(t.status)}</th></tr>
    </thead><tbody>
      ${shifts
        .map((row, index) => {
          const color = shortOverColor(row.short_over);
          return `<tr>
        <td style="${shade(index)}">${esc(row.shiftNo)}</td>
        <td style="${shade(index)}">${esc(row.station_name)}</td>
        <td style="${shade(index)}"><div class="bold">${esc(row.team_name || '-')}</div>
          <div style="font-size:7px;color:#555555">${esc(
            `${readableDate(row.shift_start)} - ${readableDate(row.shift_end)}`
          )}</div></td>
        ${[
          String(row.cashiers),
          fixed2(row.total_fuel_value),
          fixed2(row.credit_sales),
          fixed2(row.cash_expected),
          fixed2(row.cash_collected),
        ]
          .map((value) => num(value, shade(index)))
          .join('')}
        ${num(fixed2(row.short_over), `${shade(index)};${coloured(row.short_over)}`)}
        <td class="center" style="${shade(index)};${color ? `color:${color}` : ''}">${esc(
          balanceStatusLabel(row.balance_status)
        )}</td>
      </tr>`;
        })
        .join('')}
      <tr class="total"><td colspan="4" class="center">${esc(t.total)}</td>${[
        shiftTotals.total_fuel_value,
        shiftTotals.credit_sales,
        shiftTotals.cash_expected,
        shiftTotals.cash_collected,
      ]
        .map((value) => num(fixed2(value)))
        .join(
          ''
        )}${num(fixed2(shiftTotals.short_over), coloured(shiftTotals.short_over))}<td></td></tr>
    </tbody></table>`
      : '';

  return reportDocument({
    organization,
    title: `${t.title} ${period}`,
    page: SHIFTS_SUMMARY_PAGE,
    css: `
  th { background: ${main}; color: ${contrast}; }
  th.bar { text-align: center; font-size: 10px; }
  .total td { background: ${main}; color: ${contrast}; }
  table { margin-top: 15px; }`,
    body: `<div class="row" style="margin-bottom:20px">
    <div style="flex:1;max-width:120px">${logoHtml(organization, 120)}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(t.title)}</div>
      <div class="min">${esc(period)}</div>
    </div>
  </div>
  <div class="row" style="margin-top:10px">
    <div style="flex:1;padding:2px">
      <div class="min" style="color:${main}">${esc(t.printedBy)}</div>
      <div class="min">${esc(userName)}</div>
    </div>
    <div style="flex:1;padding:2px">
      <div class="min" style="color:${main}">${esc(t.printedOn)}</div>
      <div class="min">${esc(readableDate(undefined, true))}</div>
    </div>
  </div>
  ${fuelSoldTable}
  ${cashTable}
  ${shiftTable}`,
  });
}
