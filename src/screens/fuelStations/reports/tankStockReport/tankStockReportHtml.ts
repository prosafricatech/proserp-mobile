// Port of live-repo fuelStation/reports/tankStockReport/TankStockReportPDF.jsx: an A4 sheet with
// one table per day (its date spanning the block, each product's name spanning its tanks and
// TOTAL row) and the Summary over the period.

import type { FuelStation, TankStockProduct } from '../../../../api/modules/fuelStations/types';
import type { Organization } from '../../../../auth/types';
import { documentColors, esc } from '../../../../components/documents/documentHtml';
import { dictionary } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { reportDocument, stationHeader } from '../shared/fuelReportHtml';
import { fixed2 } from '../shared/reportHelpers';
import {
  productLabel,
  summarizeTankStock,
  tankStockTotals,
  type TankStockDay,
} from './tankStockData';

const t = dictionary.fuelStations.reports.tankStock;

export const TANK_STOCK_PAGE = 'a4Portrait' as const;

export function tankStockReportHtml({
  reportData,
  organization,
  station,
  from,
  to,
}: {
  reportData: TankStockDay[];
  organization: Organization;
  station: FuelStation;
  from: string;
  to: string;
}) {
  const { main, contrast } = documentColors(organization);
  const colgroup = `<colgroup>${[16, 16, 16, 13, 13, 13, 13]
    .map((width) => `<col style="width:${width}%" />`)
    .join('')}</colgroup>`;

  const heading = (firstLabel: string) => `<tr>
      <th>${esc(firstLabel)}</th>
      <th>${esc(t.product)}</th>
      <th>${esc(t.tank)}</th>
      <th>${esc(t.opening)}</th>
      <th>${esc(t.stockIn)}</th>
      <th>${esc(t.stockOut)}</th>
      <th>${esc(t.closing)}</th>
    </tr>`;

  // The label spans the block; a product's name spans its tanks and its TOTAL row.
  const body = (label: string, products: TankStockProduct[]) => {
    const rowCount = products.reduce((sum, product) => sum + product.tanks.length + 1, 0);
    const labelCell = `<td class="label" rowspan="${Math.max(rowCount, 1)}">${esc(label)}</td>`;
    if (products.length === 0) return `<tr>${labelCell}<td colspan="6"></td></tr>`;

    let first = true;
    return products
      .map((product) => {
        const totals = tankStockTotals(product.tanks);
        const productCell = `<td class="product" rowspan="${product.tanks.length + 1}">${esc(
          productLabel(product)
        )}</td>`;
        const rows = [
          ...product.tanks.map(
            (tank) => `<td>${esc(tank.tank)}</td>
          <td class="num">${fixed2(tank.opening)}</td>
          <td class="num">${fixed2(tank.stock_in)}</td>
          <td class="num">${fixed2(tank.stock_out)}</td>
          <td class="num">${fixed2(tank.closing)}</td>`
          ),
          `<td class="total">${esc(t.totalCaps)}</td>
          <td class="total num">${fixed2(totals.opening)}</td>
          <td class="total num">${fixed2(totals.stock_in)}</td>
          <td class="total num">${fixed2(totals.stock_out)}</td>
          <td class="total num">${fixed2(totals.closing)}</td>`,
        ];

        return rows
          .map((cells, index) => {
            const row = `<tr>${first ? labelCell : ''}${index === 0 ? productCell : ''}${cells}</tr>`;
            first = false;
            return row;
          })
          .join('');
      })
      .join('');
  };

  const days = reportData
    .map(
      (day) =>
        `<table class="block">${colgroup}<thead>${heading(t.date)}</thead><tbody>${body(
          readableDate(day.date),
          day.readings
        )}</tbody></table>`
    )
    .join('');

  const summary = `<table class="block summary">${colgroup}<thead>
      <tr><th colspan="7" class="center">${esc(t.summary)}</th></tr>
      ${heading(t.period)}
    </thead><tbody>${body(t.summaryCaps, summarizeTankStock(reportData))}</tbody></table>`;

  return reportDocument({
    organization,
    title: `${t.title} | ${organization.name}`,
    page: TANK_STOCK_PAGE,
    css: `
  th { background: ${main}; color: ${contrast}; padding: 2px; }
  .block { border: 0.5px solid #000; margin-top: 15px; }
  .summary { margin-top: 25px; page-break-inside: avoid; }
  .label { text-align: center; vertical-align: middle; border-right: 0.3px solid #000; }
  .product { border: 0.3px solid #000; }
  .total { background: ${main}; color: ${contrast}; font-weight: bold; font-size: 10px; }`,
    body: `${stationHeader({
      organization,
      mainColor: main,
      stationName: station.name,
      title: t.title,
      period: `${readableDate(from, true)} - ${readableDate(to, true)}`,
    })}
  ${days}
  ${summary}`,
  });
}
