import type { SalesManifestData } from '../../../../api/modules/pos/reports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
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
import { manifestItem, manifestSaleTotals, manifestSummary } from './salesManifestMath';

const t = dictionary.pos.reports.salesManifest;

// Port of SalesManifestPDF in live-repo pos/reports/salesManifest/SalesManifest.tsx
// (A4 landscape).
export function salesManifestHtml({
  reportData,
  organization,
  printedBy,
  userNames,
  separateVAT,
  financePersonnel,
}: {
  reportData: SalesManifestData;
  organization: Organization;
  printedBy?: string;
  // The "Recorded By" names picked when Filter was pressed.
  userNames: string[];
  separateVAT: boolean;
  financePersonnel: boolean;
}) {
  const { main, contrast } = documentColors(organization);
  const { filters } = reportData;
  const summary = manifestSummary(reportData);

  // ===== Filter summary =====
  const blocks = [
    infoBlock(organization, t.outlets, filters.sales_outlets.map((o) => o.name).join(', ')),
    filters.counters?.length
      ? infoBlock(organization, t.counters, filters.counters.map((c) => c.name).join(', '))
      : '',
    filters.stakeholders.length
      ? infoBlock(organization, t.clients, filters.stakeholders.map((c) => c.name).join(', '))
      : '',
    userNames.length ? infoBlock(organization, t.recordedBy, userNames.join(', ')) : '',
    filters.sales_people.length
      ? infoBlock(organization, t.salesPeople, filters.sales_people.join(', '))
      : '',
    infoBlock(organization, t.printedBy, printedBy ?? ''),
    infoBlock(organization, t.printedOn, readableDate(undefined, true)),
  ].filter(Boolean);

  // ===== Summary and collected cash distribution =====
  const summaryLine = (label: string, value: number, color?: string) =>
    `<div class="row" style="justify-content:space-between;margin-bottom:5px"><span class="min">${esc(
      label
    )}</span><span class="min"${color ? ` style="color:${color}"` : ''}>${fixed2(value)}</span></div>`;

  const summaryBlock =
    table(
      [1],
      `<tr>${th(organization, t.summary, { align: 'center', style: 'font-size:10px' })}</tr>`,
      ''
    ) +
    `<div class="min" style="color:gray;text-align:center">${esc(t.convertedNote)}</div>` +
    summaryLine(t.totalSales, summary.totalSalesVatInclusive, 'blue') +
    (separateVAT && summary.totalSalesVatInclusive - summary.totalSales > 0
      ? summaryLine(t.salesVatExcl, summary.totalSales) +
        summaryLine(t.vat, summary.totalSalesVatInclusive - summary.totalSales)
      : '') +
    (financePersonnel
      ? summaryLine(t.totalCogs, summary.totalCoGS, 'red') +
        summaryLine(t.totalProfit, summary.totalProfit, 'green')
      : '');

  const distribution = reportData.collection_distribution
    ? table(
        [0.7, 0.3],
        `<tr>${th(organization, t.collectedCashDistribution, {
          colspan: 2,
          align: 'center',
          style: 'font-size:10px',
        })}</tr>`,
        reportData.collection_distribution
          .map((cd, index) => {
            const background = rowBackground(organization, index);
            return `<tr>${td(cd.name, { background })}${td(fixed2(cd.amount), {
              background,
              align: 'right',
            })}</tr>`;
          })
          .join('') +
          `<tr>${td(t.total, { background: main, color: contrast })}${td(
            fixed2(summary.totalCollectedAmount),
            { background: main, color: contrast, align: 'right' }
          )}</tr>`,
        { className: 'distribution' }
      )
    : '';

  // ===== Sales details =====
  const sales = reportData.transactions
    .map((sale, index) => {
      const showVat = separateVAT && !!sale.vat_percentage;
      const flexes = [
        0.5,
        4,
        1.5,
        2,
        2,
        ...(showVat ? [2] : []),
        ...(financePersonnel ? [2, 2, 2] : []),
      ];
      const head = `<tr>${[
        th(organization, t.sn),
        th(organization, t.product),
        th(organization, t.quantity),
        th(organization, t.price),
        th(organization, t.amount),
        showVat ? th(organization, t.vat) : '',
        financePersonnel
          ? th(organization, t.puCost) + th(organization, t.cogs) + th(organization, t.profit)
          : '',
      ].join('')}</tr>`;
      const rows = sale.items
        .map((item, itemIndex) => {
          const background = rowBackground(organization, itemIndex);
          const line = manifestItem(item, sale, separateVAT);
          const right = { background, align: 'right' as const };
          return `<tr>${[
            td(itemIndex + 1, { background }),
            td(item.product.name, { background }),
            td(`${item.quantity} ${item.measurement_unit.symbol}`, right),
            td(fixed2(line.price), right),
            td(fixed2(line.amount), right),
            showVat ? td(line.vatExempted ? 0 : fixed2(line.vat), right) : '',
            financePersonnel
              ? td(fixed2(line.unitCost), right) +
                td(fixed2(line.cost), right) +
                td(fixed2(line.profit), right)
              : '',
          ].join('')}</tr>`;
        })
        .join('');
      const totals = manifestSaleTotals(sale, separateVAT);
      const footer = `<tr>${[
        th(organization, t.total, { colspan: 4, align: 'right' }),
        th(organization, fixed2(totals.amount), { align: 'right' }),
        showVat ? th(organization, fixed2(totals.vat), { align: 'right' }) : '',
        financePersonnel
          ? th(organization, '') +
            th(organization, fixed2(totals.cogs), { align: 'right' }) +
            th(organization, fixed2(totals.profit), { align: 'right' })
          : '',
      ].join('')}</tr>`;
      return `<div class="row" style="margin-top:20px">
  <div class="mid" style="flex:1">${esc(readableDate(sale.transaction_date))}</div>
  <div class="mid" style="flex:1">${esc(sale.transaction_no)}</div>
  <div class="mid" style="flex:2">${esc(sale.stakeholder.name)}</div>
  <div class="mid" style="flex:1">${esc(sale.reference ?? '')}</div>
</div>
<div class="mid" style="text-align:right">${esc(
        `${sale.counter} | ${t.currencyLabel} ${sale.currency.code} (${sale.currency.symbol})`
      )}</div>
<div style="background:${rowBackground(organization, index)};padding:2px">${table(
        flexes,
        head,
        rows + footer
      )}</div>`;
    })
    .join('');

  return posReportDocument({
    organization,
    title: t.titleCaps,
    subtitle: [`${readableDate(filters.from, true)} - ${readableDate(filters.to, true)}`],
    landscape: true,
    body: `${infoRow(blocks, 40)}
<div class="row" style="justify-content:space-between;gap:24px;margin-bottom:5px">
  <div style="flex:2">${summaryBlock}</div>
  <div style="flex:2;display:flex;justify-content:flex-end;align-items:flex-start">${distribution}</div>
</div>
<div style="margin-top:30px">${table(
      [1],
      `<tr>${th(organization, t.salesDetails, { align: 'center', style: 'font-size:10px' })}</tr>`,
      ''
    )}</div>
${sales}`,
  });
}
