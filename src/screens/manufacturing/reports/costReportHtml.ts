// Port of live-repo production/reports/ProductionCostReportPdf.tsx: the cost report's document
// (A4 landscape), shown in DocumentViewer and printed to PDF from the same HTML. The head, four
// KPI cards, the Cost Breakdown bars, then Material Consumptions and Ledger Expenses (always, even
// when empty) and By-Products Offset (only when there are any), each row followed by the batches
// behind it when the server lists them.

import type { ProductionCostReport } from '../../../api/modules/manufacturing/types';
import type { Organization } from '../../../auth/types';
import { esc } from '../../../components/documents/documentHtml';
import { dictionary } from '../../../i18n';
import { readableDate } from '../../dashboard/format';
import { periodLabel, twoDecimals } from './productionReportFormat';
import {
  bodyRow,
  documentHead,
  headerRow,
  htmlTable,
  kpiCards,
  productionReportPage,
  sectionHeading,
  stripe,
  type HtmlColumn,
} from './productionReportHtml';

const t = dictionary.manufacturing.reports;

/** A main row (bold, striped by its place) followed by the batches behind it, when there are any. */
const withBatches = <B>(
  organization: Organization,
  main: string,
  nested: { label: string; columns: HtmlColumn[]; batches: B[]; cells: (batch: B) => string[] }
) => {
  if (!nested.batches.length) return main;
  const rows = nested.batches
    .map((batch, index) =>
      bodyRow(nested.columns, nested.cells(batch), stripe(organization, index))
    )
    .join('');
  return `${main}
    <div class="nested">
      <div class="sub">${esc(nested.label)}</div>
      ${htmlTable(headerRow(organization, nested.columns), rows)}
    </div>`;
};

export function costReportHtml({
  report,
  organization,
  userName,
}: {
  report: ProductionCostReport;
  organization: Organization;
  userName?: string;
}) {
  const period = periodLabel(report.period, ' - ');
  const summary = report.summary;

  // ===== Cost Breakdown =====
  const materialCost = Number(summary?.total_material_cost || 0);
  const expenseCost = Number(summary?.total_ledger_expense_cost || 0);
  const byProductOffset = Number(summary?.total_by_product_offset || 0);
  const breakdownTotal = materialCost + expenseCost + byProductOffset;
  const breakdown = [
    { label: t.materials, value: materialCost, color: '#1976d2' },
    { label: t.ledgerExpenses, value: expenseCost, color: '#ed6c02' },
    { label: t.byProductOffset, value: byProductOffset, color: '#2e7d32' },
  ]
    .map((row) => {
      const share = breakdownTotal > 0 ? (row.value / breakdownTotal) * 100 : 0;
      return `<div class="row bar-row">
        <div style="width:26%">${esc(row.label)}</div>
        <div style="width:20%;text-align:right">${esc(twoDecimals(row.value))}</div>
        <div style="width:10%;text-align:right">${esc(`${share.toFixed(1)}%`)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(0, Math.min(100, share))}%;background:${row.color}"></div></div>
      </div>`;
    })
    .join('');

  // ===== Material Consumptions =====
  const materialColumns: HtmlColumn[] = [
    { label: t.sn, width: 8, center: true },
    { label: t.product, width: 24 },
    { label: t.unit, width: 10 },
    { label: t.totalQty, width: 18, right: true },
    { label: t.avgUnitCost, width: 18, right: true },
    { label: t.totalCost, width: 22, right: true },
  ];
  const materialBatchColumns: HtmlColumn[] = [
    { label: t.batch, width: 24 },
    { label: t.date, width: 24 },
    { label: t.qty, width: 16, right: true },
    { label: t.unitCost, width: 18, right: true },
    { label: t.total, width: 18, right: true },
  ];
  const materials = (report.material_consumptions ?? [])
    .map((item, index) =>
      withBatches(
        organization,
        htmlTable(
          '',
          bodyRow(
            materialColumns,
            [
              `${index + 1}.`,
              item.product?.name ?? '',
              item.measurement_unit?.symbol ?? '',
              twoDecimals(item.total_quantity),
              twoDecimals(item.average_unit_cost),
              twoDecimals(item.total_cost),
            ],
            stripe(organization, index),
            { bold: true }
          )
        ),
        {
          label: t.batchesConsumedMaterial,
          columns: materialBatchColumns,
          batches: item.batches ?? [],
          cells: (batch) => [
            batch.batchNo,
            readableDate(batch.end_date, true),
            twoDecimals(batch.quantity),
            twoDecimals(batch.unit_cost),
            twoDecimals(batch.total_cost),
          ],
        }
      )
    )
    .join('');

  // ===== Ledger Expenses =====
  const ledgerColumns: HtmlColumn[] = [
    { label: t.sn, width: 10, center: true },
    { label: t.ledger, width: 40 },
    { label: t.currency, width: 20 },
    { label: t.totalAmount, width: 30, right: true },
  ];
  const ledgers = (report.ledger_expenses ?? [])
    .map((item, index) => {
      // The exchange rate column only when one of the batches was charged in another currency.
      const batches = item.batches ?? [];
      const showExchangeRate = batches.some((batch) => Number(batch.exchange_rate || 1) !== 1);
      const columns: HtmlColumn[] = showExchangeRate
        ? [
            { label: t.batch, width: 14 },
            { label: t.date, width: 18 },
            { label: t.qty, width: 10, right: true },
            { label: t.rate, width: 12, right: true },
            { label: t.exchangeRate, width: 14, right: true },
            { label: t.total, width: 14, right: true },
            { label: t.remarks, width: 18 },
          ]
        : [
            { label: t.batch, width: 16 },
            { label: t.date, width: 20 },
            { label: t.qty, width: 12, right: true },
            { label: t.rate, width: 14, right: true },
            { label: t.total, width: 16, right: true },
            { label: t.remarks, width: 22 },
          ];
      return withBatches(
        organization,
        htmlTable(
          '',
          bodyRow(
            ledgerColumns,
            [
              `${index + 1}.`,
              item.ledger?.name ?? '',
              item.currency?.name ?? '',
              twoDecimals(item.total_amount),
            ],
            stripe(organization, index),
            { bold: true }
          )
        ),
        {
          label: t.batchesReceivingExpense,
          columns,
          batches,
          cells: (batch) => [
            batch.batchNo,
            readableDate(batch.end_date, true),
            twoDecimals(batch.quantity),
            twoDecimals(batch.rate),
            ...(showExchangeRate ? [twoDecimals(batch.exchange_rate)] : []),
            twoDecimals(batch.total),
            batch.remarks || '-',
          ],
        }
      );
    })
    .join('');

  // ===== By-Products Offset (only when there are any) =====
  const byProductColumns: HtmlColumn[] = [
    { label: t.sn, width: 10, center: true },
    { label: t.product, width: 20 },
    { label: t.unit, width: 15 },
    { label: t.totalQty, width: 25, right: true },
    { label: t.costReduction, width: 30, right: true },
  ];
  const byProductBatchColumns: HtmlColumn[] = [
    { label: t.batch, width: 20 },
    { label: t.date, width: 22 },
    { label: t.qty, width: 16, right: true },
    { label: t.marketValuePerUnit, width: 21, right: true },
    { label: t.totalMarketValue, width: 21, right: true },
  ];
  const byProductItems = report.by_products ?? [];
  const byProducts = byProductItems.length
    ? `${sectionHeading(organization, t.byProductsOffset)}
      ${htmlTable(headerRow(organization, byProductColumns), '')}
      ${byProductItems
        .map((item, index) =>
          withBatches(
            organization,
            htmlTable(
              '',
              bodyRow(
                byProductColumns,
                [
                  `${index + 1}.`,
                  item.product?.name ?? '',
                  item.measurement_unit?.symbol ?? '',
                  twoDecimals(item.total_quantity),
                  twoDecimals(item.total_market_value),
                ],
                stripe(organization, index),
                { bold: true }
              )
            ),
            {
              label: t.batchesProducingByProduct,
              columns: byProductBatchColumns,
              batches: item.batches ?? [],
              cells: (batch) => [
                batch.batchNo ?? '',
                readableDate(batch.end_date, true),
                twoDecimals(batch.quantity),
                twoDecimals(batch.market_value_per_unit),
                twoDecimals(batch.total_market_value),
              ],
            }
          )
        )
        .join('')}`
    : '';

  const body = `
  ${documentHead({ organization, title: t.productionCostReport, period, userName })}
  ${kpiCards(organization, [
    { label: t.totalMaterialCost, value: twoDecimals(summary?.total_material_cost) },
    { label: t.totalExpenseCost, value: twoDecimals(summary?.total_ledger_expense_cost) },
    { label: t.byProductOffset, value: twoDecimals(summary?.total_by_product_offset) },
    { label: t.netProductionCost, value: twoDecimals(summary?.net_production_cost) },
  ])}
  ${sectionHeading(organization, t.costBreakdown)}
  <div class="breakdown">${breakdown}</div>
  ${sectionHeading(organization, t.materialConsumptions)}
  ${htmlTable(headerRow(organization, materialColumns), '')}
  ${materials}
  ${sectionHeading(organization, t.ledgerExpenses)}
  ${htmlTable(headerRow(organization, ledgerColumns), '')}
  ${ledgers}
  ${byProducts}`;

  return productionReportPage({
    organization,
    title: t.productionCostReport,
    documentTitle: `${t.productionCostReport} ${period}`,
    period,
    body,
    css: `
  .head { margin-bottom: 12px; }
  .printed { margin-bottom: 8px; }
  .kpis { margin-bottom: 8px; gap: 6px; }
  .kpi { border-radius: 2px; }
  .section { margin: 14px 0 8px; }
  .breakdown { border: 0.5px solid #CCCCCC; border-radius: 2px; padding: 6px; margin-bottom: 8px; }
  .bar-row { align-items: center; padding: 1px 0; margin-bottom: 8px; font-size: 7.5px; }
  .bar-row:last-child { margin-bottom: 0; }
  .bar-track { width: 44%; height: 6px; margin-left: 6px; border-radius: 3px;
    background: #ECECEC; overflow: hidden; }
  .bar-fill { height: 6px; border-radius: 3px; }
  .nested { margin: 1px 0 3px; }
  .sub { font-size: 7px; font-weight: bold; margin: 2px 0; color: #555555; }
  .footer { color: #777777; }`,
  });
}
