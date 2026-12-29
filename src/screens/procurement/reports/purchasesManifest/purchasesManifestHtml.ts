import type { PurchasesManifestData } from '../../../../api/modules/procurement/reports/services';
import type { Organization } from '../../../../auth/types';
import { documentColors } from '../../../../components/documents/documentHtml';
import { getLetterhead } from '../../../../components/documents/letterhead';
import { dictionary } from '../../../../i18n';
import {
  getUserName,
  type ManifestUser,
} from '../../../../lib/excel/exporters/procurementPurchaseManifest';
import { readableDate } from '../../../dashboard/format';
import { esc, reportCostCentersToShow, reportDocument, reportTable } from '../shared/reportHtml';
import { isFullyFulfilled, manifestAmounts } from './manifestAmounts';

const dict = dictionary.procurement.reports.procurementReports.purchasesManifest;
const statusLabel = (status?: string | null) =>
  (dict.statusOptions as Record<string, string>)[status ?? ''] ?? status ?? '';

const fmt = (value: number) =>
  (value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtCurrency = (amount: number, symbol: string) => `${symbol} ${fmt(amount)}`;

type Totals = Record<string, { symbol: string; total: number }>;

// Port of live-repo procurement/reports/purchasesManifest/PurchasesManifestPDF.tsx (A4 landscape).
export function purchasesManifestHtml({
  reportData,
  organization,
  user,
  accessibleCostCenters,
}: {
  reportData: PurchasesManifestData;
  organization: Organization;
  user: ManifestUser;
  accessibleCostCenters: unknown[];
}) {
  const { main, light, contrast } = documentColors(organization);
  const { filters, items } = reportData;
  const costCentersToShow = reportCostCentersToShow(filters.cost_centers, accessibleCostCenters);

  // Web keys these totals by currency code (an order without one lands under "undefined").
  const sum = (amount: (item: (typeof items)[number]) => number) =>
    items.reduce<Totals>((acc, item) => {
      const code = String(item.currency?.code);
      const symbol = item.currency?.code || item.currency?.symbol || 'TZS';
      if (!acc[code]) acc[code] = { symbol, total: 0 };
      acc[code].total += amount(item);
      return acc;
    }, {});
  const orderedTotals = sum((item) => (item.quantity_ordered || 0) * (item.rate || 0));
  const receivedTotals = sum((item) => manifestAmounts(item).receivedAmt);
  const pendingTotals = sum((item) => manifestAmounts(item).pendingAmt);

  const period = `${readableDate(filters.from)} — ${readableDate(filters.to)}`;
  const filterItem = (label: string, value: string) =>
    `<div class="filter"><div class="filter-label">${esc(label)}</div><div class="filter-value">${esc(value)}</div></div>`;
  const filterBand = `<div class="band">
    ${filterItem(dict.reportingPeriod, period)}
    ${filterItem(dict.statusFilter, statusLabel(filters.status || 'All'))}
    ${costCentersToShow.length ? filterItem(dict.costCenters, costCentersToShow.map((cc) => cc.name).join(', ')) : ''}
    ${filters.suppliers?.length ? filterItem(dict.suppliersVendors, filters.suppliers.map((s) => s.name).join(', ')) : ''}
    ${filterItem(dict.printedBy, getUserName(user))}
  </div>`;

  const flexes = [0.4, 1.2, 1.6, 2.5, 1.0, 1.8, 1.0, 1.0, 1.0, 1.2, 1.6, 1.6, 1.6];
  const th = (label: string, right = false) =>
    `<th class="cell" style="background:${main};color:${contrast};border-color:${main};${right ? 'text-align:right' : ''}">${esc(label)}</th>`;
  const head = `<tr>${[
    th(dict.sn),
    th(dict.orderNo),
    th(dict.dates),
    th(dict.productDetails),
    th(dict.status),
    th(dict.supplierVendor),
    th(dict.qtyOrdered, true),
    th(dict.qtyReceived, true),
    th(dict.qtyPending, true),
    th(dict.rate, true),
    th(dict.orderedAmount, true),
    th(dict.receivedAmount, true),
    th(dict.pendingAmount, true),
  ].join('')}</tr>`;

  const rows = items
    .map((item, index) => {
      const background = index % 2 === 0 ? '#FFFFFF' : light;
      const { billed, qtyPending, itemAmount, receivedAmt, pendingAmt } = manifestAmounts(item);
      const statusColor = isFullyFulfilled(item.status) ? '#2e7d32' : '#b45309';
      const unit = item.measurement_unit?.symbol || '';
      const money = item.currency?.code || item.currency?.symbol || '';
      const td = (value: string, style = '') =>
        `<td class="cell" style="background:${background};${style}">${value}</td>`;
      return `<tr>
        ${td(String(index + 1))}
        ${td(esc(item.orderNo), 'font-weight:bold')}
        ${td(
          `${esc(dict.ordered)}: ${esc(readableDate(item.order_date))}${
            item.date_required
              ? `<div class="secondary">${esc(dict.required)}: ${esc(readableDate(item.date_required))}</div>`
              : ''
          }`
        )}
        ${td(esc(item.product?.name || '-'))}
        ${td(esc(statusLabel(item.status)), `color:${statusColor};font-weight:bold`)}
        ${td(esc(item.vendor?.name || '-'))}
        ${td(esc(`${(item.quantity_ordered || 0).toLocaleString()} ${unit}`), 'text-align:right')}
        ${td(billed ? '—' : esc(`${(item.quantity_received || 0).toLocaleString()} ${unit}`), 'text-align:right')}
        ${td(billed ? '—' : esc(`${(qtyPending || 0).toLocaleString()} ${unit}`), 'text-align:right')}
        ${td(esc(fmt(item.rate)), 'text-align:right')}
        ${td(esc(fmtCurrency(itemAmount, money)), 'text-align:right')}
        ${td(esc(fmtCurrency(receivedAmt, money)), 'text-align:right')}
        ${td(esc(fmtCurrency(pendingAmt, money)), 'text-align:right')}
      </tr>`;
    })
    .join('');

  const totalsSection = (label: string, totals: Totals) => `<div class="totals">
    <div class="totals-row" style="background:${main};border-radius:2px"><span class="totals-label" style="color:${contrast}">${esc(label)}</span></div>
    ${Object.entries(totals)
      .map(
        ([code, { symbol, total }]) =>
          `<div class="totals-row" style="background:${light}"><span class="totals-label" style="color:${main}">${esc(code)}</span><span class="totals-amount" style="color:${main}">${esc(fmtCurrency(total, symbol))}</span></div>`
      )
      .join('')}
  </div>`;

  const styles = `<style>
    .band { display: flex; flex-wrap: wrap; border: 0.5px solid #D0D0D0; border-radius: 2px; padding: 6px; margin-bottom: 8px; }
    .filter { width: 48%; margin-bottom: 4px; }
    .filter-label { font-size: 6px; font-weight: bold; text-transform: uppercase; color: #888888; margin-bottom: 1.5px; }
    .filter-value { font-size: 7px; }
    .cell { border: 0.5px solid #C5C5C5; padding: 3px; font-size: 6.2px; }
    th.cell { font-size: 6.5px; }
    .secondary { font-size: 5.5px; color: #777777; margin-top: 1.5px; }
    .totals-wrap { display: flex; flex-direction: row; gap: 2px; }
    .totals { margin-top: 10px; width: 33%; }
    .totals-row { display: flex; flex-direction: row; padding: 5px 6px; border-bottom: 0.5px solid #D0D0D0; }
    .totals-label { flex: 1; font-size: 8px; font-weight: bold; }
    .totals-amount { font-size: 8px; font-weight: bold; text-align: right; }
    .powered { text-align: center; font-size: 7px; margin-top: 12px; }
  </style>`;

  // Web PageFooter: nothing when the letterhead has a footer image.
  const powered = getLetterhead(organization, 'A4', 'landscape').footer
    ? ''
    : '<div class="powered">Powered by: proserp.co.tz</div>';

  return reportDocument({
    organization,
    title: dict.onScreenTitle,
    subtitle: [period],
    body: `${styles}${filterBand}${reportTable(flexes, head, rows)}
      <div class="totals-wrap">
        ${totalsSection(dict.totalOrderedAmount, orderedTotals)}
        ${totalsSection(dict.totalReceivedAmount, receivedTotals)}
        ${totalsSection(dict.totalPendingAmount, pendingTotals)}
      </div>
      ${powered}`,
    landscape: true,
  });
}
