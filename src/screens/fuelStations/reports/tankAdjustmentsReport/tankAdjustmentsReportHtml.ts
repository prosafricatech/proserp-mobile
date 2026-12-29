// Port of live-repo fuelStation/reports/tankAdjustmentsReport/TankAdjustmentsReportPDF.jsx: A4
// landscape. The first page has the header, the net change per product and the Summary with the
// total value; the adjustments per station follow on a new page, under a heading row repeated on
// every page. expo-print cannot number pages from HTML, so web's page footer
// ("Organization | 1 / 2") closes each part without the page number.

import type { TankAdjustmentRow } from '../../../../api/modules/fuelStations/types';
import type { Organization } from '../../../../auth/types';
import { documentColors, esc } from '../../../../components/documents/documentHtml';
import { dictionary } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { logoHtml, reportDocument } from '../shared/fuelReportHtml';
import {
  formatQuantity,
  formatSigned,
  groupByStation,
  signedQuantity,
  signedValue,
  summarizeAdjustments,
  totalsByProduct,
  totalValue,
  type AdjustmentSummary,
} from './summarizeAdjustments';

const t = dictionary.fuelStations.reports.tankAdjustments;

export const TANK_ADJUSTMENTS_PAGE = 'a4Landscape' as const;

const MUTED = '#6B7280';
const LINE = '#E5E7EB';
const TINT = '#F7F7F9';
const GAIN = '#15803D';
const LOSS = '#B91C1C';

const netColor = (value: number) => (value > 0 ? GAIN : value < 0 ? LOSS : '#111827');

type Column<T> = {
  label: string;
  width: number;
  number?: boolean;
  value: (row: T) => string;
  color?: (row: T) => string;
};

export function tankAdjustmentsReportHtml({
  reportData,
  organization,
  stationNames,
  from,
  to,
}: {
  reportData: TankAdjustmentRow[];
  organization: Organization;
  /** The stations the report was run for, '' for all. */
  stationNames: string;
  from: string;
  to: string;
}) {
  const { main, contrast } = documentColors(organization);

  const colgroup = <T>(columns: Column<T>[]) =>
    `<colgroup>${columns.map((column) => `<col style="width:${column.width}%" />`).join('')}</colgroup>`;
  const head = <T>(columns: Column<T>[]) =>
    `<tr>${columns
      .map((column) => `<th class="${column.number ? 'num' : ''}">${esc(column.label)}</th>`)
      .join('')}</tr>`;
  const row = <T>(columns: Column<T>[], item: T, index: number) =>
    `<tr style="background:${index % 2 ? TINT : '#FFFFFF'}">${columns
      .map(
        (column) =>
          `<td class="${column.number ? 'num' : ''}" style="color:${
            column.color ? column.color(item) : '#111827'
          }">${esc(column.value(item))}</td>`
      )
      .join('')}</tr>`;

  const summaryColumns: Column<AdjustmentSummary>[] = [
    { label: t.station, width: 20, value: (item) => item.station },
    { label: t.tank, width: 19, value: (item) => item.tank },
    { label: t.product, width: 14, value: (item) => item.product },
    { label: t.added, width: 11, number: true, value: (item) => formatQuantity(item.added) },
    { label: t.removed, width: 11, number: true, value: (item) => formatQuantity(item.removed) },
    {
      label: t.net,
      width: 11,
      number: true,
      value: (item) => formatSigned(item.net),
      color: (item) => netColor(item.net),
    },
    {
      label: t.netValue,
      width: 14,
      number: true,
      value: (item) => formatSigned(item.netValue),
      color: (item) => netColor(item.netValue),
    },
  ];

  const detailColumns: Column<TankAdjustmentRow>[] = [
    { label: t.date, width: 12, value: (item) => readableDate(item.date, true) },
    {
      label: t.shift,
      width: 9,
      value: (item) =>
        item.shift_status === 'closed'
          ? (item.shiftNo ?? '')
          : `${item.shiftNo ?? ''} (${t.openShift})`,
    },
    { label: t.cashier, width: 8, value: (item) => item.cashier ?? '' },
    { label: t.tank, width: 11, value: (item) => item.tank },
    { label: t.product, width: 9, value: (item) => item.product },
    {
      label: t.quantity,
      width: 8,
      number: true,
      value: (item) => formatSigned(signedQuantity(item)),
      color: (item) => netColor(signedQuantity(item)),
    },
    { label: t.price, width: 7, number: true, value: (item) => formatQuantity(item.price) },
    {
      label: t.value,
      width: 11,
      number: true,
      value: (item) => formatSigned(signedValue(item)),
      color: (item) => netColor(signedValue(item)),
    },
    { label: t.description, width: 15, value: (item) => item.description ?? '' },
    { label: t.recordedBy, width: 10, value: (item) => item.creator ?? '' },
  ];

  const header = `<div class="head">
    <div style="max-width:${organization.logo_path ? 130 : 280}px">${logoHtml(organization)}</div>
    <div style="text-align:right;max-width:460px">
      <div style="font-size:16px;color:${main}">${esc(t.title)}</div>
      <div style="font-size:9px;margin-top:3px">${esc(stationNames || t.allStations)}</div>
      <div style="font-size:9px;margin-top:2px;color:${MUTED}">${esc(
        `${readableDate(from, true)} - ${readableDate(to, true)}`
      )}</div>
    </div>
  </div>`;

  const cards = `<div class="cards">${totalsByProduct(reportData)
    .map(
      (total) => `<div class="card">
      <div style="font-size:8px;color:${MUTED}">${esc(
        `${total.product}${total.unit ? ` (${total.unit})` : ''}`
      )}</div>
      <div style="font-size:15px;margin:3px 0;color:${netColor(total.net)}">${esc(
        formatSigned(total.net)
      )}</div>
      <div style="font-size:9px;margin-bottom:3px;color:${netColor(total.netValue)}">${esc(
        `${t.value} ${formatSigned(total.netValue)}`
      )}</div>
      <div style="font-size:7.5px;color:${MUTED}">${esc(
        `${t.added} ${formatQuantity(total.added)}   |   ${t.removed} ${formatQuantity(total.removed)}`
      )}</div>
    </div>`
    )
    .join('')}</div>`;

  const total = totalValue(reportData);
  const summary = `<div style="font-size:11px;color:${main};margin-bottom:5px">${esc(t.summary)}</div>
  <table>${colgroup(summaryColumns)}<thead>${head(summaryColumns)}</thead><tbody>${summarizeAdjustments(
    reportData
  )
    .map((item, index) => row(summaryColumns, item, index))
    .join('')}</tbody></table>
  <div class="total-row">
    <span>${esc(t.totalValue)}</span>
    <span style="color:${netColor(total)}">${esc(formatSigned(total))}</span>
  </div>`;

  const details = `<table>${colgroup(detailColumns)}<thead>${head(detailColumns)}</thead><tbody>${groupByStation(
    reportData
  )
    .map(
      (group) =>
        `<tr><td class="station" colspan="${detailColumns.length}">${esc(group.station)}</td></tr>${group.items
          .map((item, index) => row(detailColumns, item, index))
          .join('')}`
    )
    .join('')}</tbody></table>`;

  const footer = `<div class="footer">${esc(organization.name)}</div>`;

  return reportDocument({
    organization,
    title: `${t.title} | ${organization.name}`,
    page: TANK_ADJUSTMENTS_PAGE,
    css: `
  .head { display: flex; justify-content: space-between; align-items: flex-end;
    border-bottom: 2px solid ${main}; padding-bottom: 8px; margin-bottom: 14px; }
  .cards { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
  .card { width: 190px; border: 0.5px solid ${LINE}; border-left: 3px solid ${main}; padding: 8px;
    page-break-inside: avoid; }
  th { background: ${main}; color: ${contrast}; font-size: 8px; font-weight: normal; padding: 4px 5px; }
  td { padding: 4px 5px; border-bottom: 0.5px solid ${LINE}; }
  .total-row { display: flex; justify-content: space-between; border-top: 1px solid ${main};
    font-size: 9px; padding: 4px 5px; page-break-inside: avoid; }
  td.station { font-size: 10px; color: ${main}; padding: 3px 0; padding-top: 11px;
    border-bottom: 1px solid ${main}; background: #FFFFFF; }
  .details { page-break-before: always; }
  .footer { margin-top: 14px; font-size: 7px; color: ${MUTED}; text-align: right; }`,
    body: `${header}
  ${cards}
  ${summary}
  ${footer}
  <div class="details">
    ${details}
    ${footer}
  </div>`,
  });
}
