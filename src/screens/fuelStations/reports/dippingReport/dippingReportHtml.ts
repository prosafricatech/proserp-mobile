// Port of live-repo fuelStation/reports/dippingReport/DippingReportPDF.jsx: an A3 sheet (landscape
// with every column, portrait once a switch hides some), one table per dipping (its period, then
// per product its tanks and a TOTAL row) and the Summary over the whole period. The optional
// columns share their width among those still shown, as on web.

import type { DippingReportEntry, FuelStation } from '../../../../api/modules/fuelStations/types';
import type { Organization } from '../../../../auth/types';
import { documentColors, esc } from '../../../../components/documents/documentHtml';
import { dictionary } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { pdfFigure, reportDocument, stationHeader, type PageSize } from '../shared/fuelReportHtml';
import {
  dippingTotals,
  summarizeDippings,
  tankDifferenceOf,
  withAccumulatedDeviation,
  type DippingTotals,
} from './dippingReportData';

const t = dictionary.fuelStations.reports.dipping;

export type DippingToggles = { showCumulativeDeviation: boolean; showCalculatedStock: boolean };

/** Web pageOrientation: landscape with both switches on, else portrait (A3 either way). */
export const dippingPage = ({ showCumulativeDeviation, showCalculatedStock }: DippingToggles) =>
  (showCumulativeDeviation && showCalculatedStock ? 'a3Landscape' : 'a3Portrait') as PageSize;

type OptionalColumn = 'cumulativeDeviation' | 'calculatedStock' | 'stockDeviation';

/**
 * Web computeToggleWidths + tankNameWidth: the widths of a tank row (in % of the tanks area),
 * the hidden optional columns' share handed to those still shown, or to the tank name when
 * none is.
 */
const tankAreaWidths = ({ showCumulativeDeviation, showCalculatedStock }: DippingToggles) => {
  const weights: Record<OptionalColumn, number> = {
    cumulativeDeviation: 14.5,
    calculatedStock: 11.3,
    stockDeviation: 11.4,
  };
  const visible: Record<OptionalColumn, boolean> = {
    cumulativeDeviation: showCumulativeDeviation,
    calculatedStock: showCalculatedStock,
    stockDeviation: showCumulativeDeviation,
  };
  const budget = 38.3;
  const keys = (Object.keys(weights) as OptionalColumn[]).filter((key) => visible[key]);
  const total = keys.reduce((sum, key) => sum + weights[key], 0);
  const optional: Record<OptionalColumn, number> = {
    cumulativeDeviation: 0,
    calculatedStock: 0,
    stockDeviation: 0,
  };
  if (total > 0) keys.forEach((key) => (optional[key] = (weights[key] / total) * budget));
  const used = optional.cumulativeDeviation + optional.calculatedStock + optional.stockDeviation;

  return { tank: 9.5 + (budget - used), ...optional };
};

type Line = {
  tank: string;
  opening?: number | null;
  stock_in?: number | null;
  stock_out?: number | null;
  reading?: number | null;
  deviation?: number | null;
  calculated_stock?: number | null;
  cummulative_deviation?: number | null;
  tankDifference: number;
  cumulative: number;
};

type Group = { key: string | number; name: string; lines: Line[]; totals: DippingTotals };

export function dippingReportHtml({
  reportData,
  organization,
  station,
  from,
  to,
  toggles,
}: {
  reportData: DippingReportEntry[];
  organization: Organization;
  station: FuelStation;
  from: string;
  to: string;
  toggles: DippingToggles;
}) {
  const { main, light, contrast } = documentColors(organization);
  const { showCumulativeDeviation, showCalculatedStock } = toggles;
  const widths = tankAreaWidths(toggles);

  // One table per block: Period 6%, the product 7% and the tanks 93% of the remaining 94%.
  const area = 0.93 * 0.94;
  const columns = [
    6,
    7 * 0.94,
    widths.tank * area,
    8 * area,
    8 * area,
    10.2 * area,
    8 * area,
    11.3 * area,
    6.7 * area,
    ...(showCumulativeDeviation ? [widths.cumulativeDeviation * area] : []),
    ...(showCalculatedStock ? [widths.calculatedStock * area] : []),
    ...(showCumulativeDeviation ? [widths.stockDeviation * area] : []),
  ];
  const colgroup = `<colgroup>${columns
    .map((width) => `<col style="width:${width}%" />`)
    .join('')}</colgroup>`;
  const columnCount = columns.length;

  const heading = `<tr>
      <th>${esc(t.period)}</th>
      <th colspan="2" class="center">${esc(t.details)}</th>
      <th>${esc(t.opening)}</th>
      <th>${esc(t.stockIn)}</th>
      <th>${esc(t.stockOut)}</th>
      <th>${esc(t.closing)}</th>
      <th>${esc(t.tankDifference)}</th>
      <th>${esc(t.deviation)}</th>
      ${showCumulativeDeviation ? `<th>${esc(t.cumulativeDeviation)}</th>` : ''}
      ${showCalculatedStock ? `<th>${esc(t.calculatedStock)}</th>` : ''}
      ${showCumulativeDeviation ? `<th>${esc(t.stockDeviation)}</th>` : ''}
    </tr>`;

  // Tank rows alternate white and the organization's light colour.
  const lineCells = (line: Line, index: number) => {
    const shade = `background:${index % 2 === 0 ? '#FFFFFF' : light}`;
    const figures = [
      line.opening,
      line.stock_in,
      line.stock_out,
      line.reading,
      line.tankDifference,
      line.deviation,
      ...(showCumulativeDeviation ? [line.cumulative] : []),
      ...(showCalculatedStock ? [line.calculated_stock] : []),
      ...(showCumulativeDeviation ? [line.cummulative_deviation] : []),
    ];
    return `<td class="tank" style="${shade}">${esc(line.tank)}</td>${figures
      .map((value) => `<td class="num" style="${shade}">${pdfFigure(value)}</td>`)
      .join('')}`;
  };

  const totalCells = (totals: DippingTotals) => `<td class="total">${esc(t.totalCaps)}</td>
      ${[
        totals.opening,
        totals.stockIn,
        totals.stockOut,
        totals.reading,
        totals.tankDifference,
        totals.deviation,
      ]
        .map((value) => `<td class="total num">${pdfFigure(value)}</td>`)
        .join('')}
      ${showCumulativeDeviation ? '<td class="total"></td>' : ''}
      ${showCalculatedStock ? `<td class="total num">${pdfFigure(totals.calculatedStock)}</td>` : ''}
      ${showCumulativeDeviation ? `<td class="total num">${pdfFigure(totals.cumulativeDeviation)}</td>` : ''}`;

  // The period cell spans the block; each product's name spans its tanks and TOTAL row; a gap
  // row parts two products (web marginBottom 10).
  const body = (period: string, groups: Group[]) => {
    const rowCount =
      groups.reduce((sum, group) => sum + group.lines.length + 1, 0) +
      Math.max(groups.length - 1, 0);
    const periodCell = `<td class="period pre" rowspan="${Math.max(rowCount, 1)}">${esc(period)}</td>`;
    if (groups.length === 0) {
      return `<tr>${periodCell}<td colspan="${columnCount - 1}"></td></tr>`;
    }

    let first = true;
    const rows: string[] = [];
    groups.forEach((group, groupIndex) => {
      const productCell = `<td class="product" rowspan="${group.lines.length + 1}">${esc(group.name)}</td>`;
      const cells = [
        ...group.lines.map((line, index) => lineCells(line, index)),
        totalCells(group.totals),
      ];
      cells.forEach((content, index) => {
        rows.push(`<tr>${first ? periodCell : ''}${index === 0 ? productCell : ''}${content}</tr>`);
        first = false;
      });
      if (groupIndex < groups.length - 1) {
        rows.push(`<tr><td class="gap" colspan="${columnCount - 1}"></td></tr>`);
      }
    });

    return rows.join('');
  };

  const dippings = withAccumulatedDeviation(reportData)
    .map((dipping) => {
      const period = [
        readableDate(dipping.from, true),
        t.toWord,
        readableDate(dipping.to, true),
        '',
        dipping.dippingNo ?? '',
      ].join('\n');
      const groups: Group[] = dipping.readings.map((reading, index) => ({
        key: `${reading.id}-${index}`,
        name: reading.name,
        lines: reading.tanks.map((tank) => ({
          ...tank,
          tankDifference: tankDifferenceOf(tank),
          cumulative: tank.accumulated_deviation,
        })),
        totals: dippingTotals(reading.tanks),
      }));

      return `<table class="block">${colgroup}<thead>${heading}</thead><tbody>${body(
        period,
        groups
      )}</tbody></table>`;
    })
    .join('');

  const summaryGroups: Group[] = summarizeDippings(reportData).map((product) => ({
    key: product.id,
    name: product.name,
    lines: product.tanks.map((tank) => ({
      ...tank,
      tankDifference: tank.tank_difference,
      cumulative: tank.running_deviation,
    })),
    totals: dippingTotals(product.tanks),
  }));
  const summaryPeriod = [
    readableDate(from, true),
    t.toWord,
    readableDate(to, true),
    '',
    t.summaryCaps,
  ].join('\n');
  const summary = `<table class="block summary">${colgroup}<thead>
      <tr><th colspan="${columnCount}" class="center">${esc(t.summary)}</th></tr>
      ${heading}
    </thead><tbody>${body(summaryPeriod, summaryGroups)}</tbody></table>`;

  return reportDocument({
    organization,
    title: `${t.title} | ${organization.name}`,
    page: dippingPage(toggles),
    css: `
  th { background: ${main}; color: ${contrast}; padding: 2px; }
  .block { border: 0.5px solid #000; margin-top: 20px; }
  .summary { margin-top: 24px; }
  .period { text-align: center; vertical-align: middle; border-right: 0.3px solid #000; }
  .product { border: 0.3px solid #000; }
  .tank { border-left: 0.3px solid #000; }
  .total { background: ${main}; color: ${contrast}; font-weight: bold; }
  .gap { height: 10px; padding: 0; }`,
    body: `${stationHeader({
      organization,
      mainColor: main,
      stationName: station.name,
      title: t.title,
      period: `${readableDate(from, true)} - ${readableDate(to, true)}`,
    })}
  ${dippings}
  ${summary}`,
  });
}
