// Port of live-repo production/reports/ProductionOutputReportPdf.tsx: the output report's document
// (A4 landscape), shown in DocumentViewer and printed to PDF from the same HTML. The head and the
// KPI cards (Total Batches, Total Output Value, By-Product Value), the Product Summary table, then
// Batch Detail: per batch its number, a header row (Duration, Work Center, Cost Center, Output
// Value, By-Product Val), and a block kept on one page with the batch's figures, its Outputs and,
// when it has any, its By-Products.

import type { ProductionOutputReport } from '../../../api/modules/manufacturing/types';
import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import { dictionary } from '../../../i18n';
import { readableDate } from '../../dashboard/format';
import { periodLabel, threeDecimals, twoDecimals } from './productionReportFormat';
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

type Batch = ProductionOutputReport['batches'][number];

/** One batch: its figures, its outputs and its by-products (web BatchBlock). */
function batchBlock(organization: Organization, batch: Batch) {
  const { main, light, contrast } = documentColors(organization);

  const figures: HtmlColumn[] = [
    { label: t.duration, width: 20 },
    { label: t.workCenter, width: 20 },
    { label: t.costCenter, width: 20 },
    { label: t.outputValue, width: 20, right: true },
    { label: t.byProductVal, width: 20, right: true },
  ];
  const figuresRow = bodyRow(
    figures,
    [
      `${readableDate(batch.start_date, true)} - ${readableDate(batch.end_date, true)}`,
      batch.work_center?.name ?? '',
      batch.work_center?.cost_center?.name ?? '',
      twoDecimals(batch.total_output_value),
      twoDecimals(batch.total_by_product_value),
    ],
    'transparent',
    { bold: true }
  );

  const outputColumns: HtmlColumn[] = [
    { label: t.sn, width: 8 },
    { label: t.product, width: 18 },
    { label: t.unit, width: 14 },
    { label: t.qty, width: 15, right: true },
    { label: t.unitCost, width: 15, right: true },
    { label: t.totalValue, width: 15, right: true },
    { label: t.valuePercent, width: 15, right: true },
  ];
  const outputRows = (batch.outputs ?? [])
    .map((output, index) =>
      bodyRow(
        outputColumns,
        [
          `${index + 1}.`,
          output.product?.name ?? '',
          output.measurement_unit?.symbol ?? '',
          threeDecimals(output.quantity),
          threeDecimals(output.unit_cost),
          twoDecimals(output.total_value),
          `${threeDecimals(output.value_percentage)}%`,
        ],
        stripe(organization, index)
      )
    )
    .join('');

  // Web draws the by-products as a lighter sub-table: a main-colour band, then rows with side
  // padding, odd rows in the light colour, figures (and their headings) on the right.
  const byProducts = batch.by_products ?? [];
  const byProductColumns = [
    { label: t.product, right: false },
    { label: t.unit, right: false },
    { label: t.qty, right: true },
    { label: t.marketValuePerUnit, right: true },
    { label: t.totalMarketValue, right: true },
  ];
  const byProductCell = (value: string, right: boolean) =>
    `<div style="width:20%;padding:0 2px;${right ? 'text-align:right' : ''}">${esc(value)}</div>`;
  const byProductsHtml = byProducts.length
    ? `<div class="sub" style="margin-top:4px">${esc(t.byProducts)}</div>
      <div class="row sub-head" style="background:${main};color:${contrast}">
        ${byProductColumns.map((column) => byProductCell(column.label, column.right)).join('')}
      </div>
      ${byProducts
        .map(
          (byProduct, index) =>
            `<div class="row sub-row" style="background:${index % 2 !== 0 ? light : 'transparent'}">
              ${byProductCell(byProduct.product?.name ?? '', false)}
              ${byProductCell(byProduct.measurement_unit?.symbol ?? '', false)}
              ${byProductCell(threeDecimals(byProduct.quantity), true)}
              ${byProductCell(twoDecimals(byProduct.market_value_per_unit), true)}
              ${byProductCell(twoDecimals(byProduct.total_market_value), true)}
            </div>`
        )
        .join('')}`
    : '';

  return `<div class="batch">
    ${htmlTable('', figuresRow)}
    <div class="sub center">${esc(t.outputs)}</div>
    ${htmlTable(headerRow(organization, outputColumns), outputRows)}
    ${byProductsHtml}
  </div>`;
}

export function outputReportHtml({
  report,
  organization,
  userName,
}: {
  report: ProductionOutputReport;
  organization: Organization;
  userName?: string;
}) {
  const { main } = documentColors(organization);
  const { summary, batches } = report;
  const period = periodLabel(report.period, ' - ');

  // ===== Product Summary =====
  const productColumns: HtmlColumn[] = [
    { label: t.finishedProduct, width: 20 },
    { label: t.unit, width: 16 },
    { label: t.qtyProduced, width: 16, right: true },
    { label: t.avgUnitCost, width: 16, right: true },
    { label: t.totalValue, width: 16, right: true },
    { label: t.batches, width: 16, right: true },
  ];
  const productRows = (summary?.products ?? [])
    .map((item, index) =>
      bodyRow(
        productColumns,
        [
          item.product?.name ?? '',
          item.measurement_unit?.symbol || item.measurement_unit?.name || '',
          threeDecimals(item.total_quantity),
          threeDecimals(item.average_unit_cost),
          twoDecimals(item.total_value),
          String(item.batch_count ?? ''),
        ],
        stripe(organization, index)
      )
    )
    .join('');

  // ===== Batch Detail =====
  const batchHeader: HtmlColumn[] = [
    { label: t.duration, width: 20 },
    { label: t.workCenter, width: 20 },
    { label: t.costCenter, width: 20 },
    { label: t.outputValue, width: 20 },
    { label: t.byProductVal, width: 20 },
  ];
  const batchesHtml = (batches ?? [])
    .map(
      (batch, index) =>
        `<div class="batch-no" style="color:${main};margin-top:${index > 0 ? 20 : 4}px">${esc(batch.batchNo)}</div>
        ${htmlTable(headerRow(organization, batchHeader), '')}
        ${batchBlock(organization, batch)}`
    )
    .join('');

  const body = `
  ${documentHead({ organization, title: t.productionOutputReport, period, userName })}
  ${kpiCards(organization, [
    { label: t.totalBatches, value: String(summary?.total_batches ?? 0) },
    { label: t.totalOutputValue, value: twoDecimals(summary?.total_output_value) },
    { label: t.byProductValue, value: twoDecimals(summary?.total_by_product_value) },
  ])}
  ${sectionHeading(organization, t.productSummary)}
  ${htmlTable(headerRow(organization, productColumns), productRows)}
  ${sectionHeading(organization, t.batchDetail)}
  ${batchesHtml}`;

  return productionReportPage({
    organization,
    title: t.productionOutputReport,
    documentTitle: `${t.productionOutputReport} ${period}`,
    period,
    body,
    css: `
  .head { margin-bottom: 16px; }
  .printed { margin: 10px 0; }
  .kpis { margin-bottom: 14px; }
  .kpi { border-radius: 3px; padding: 8px; }
  .kpi-label { text-transform: uppercase; margin-bottom: 3px; }
  .section { margin: 10px 0 5px; text-transform: uppercase; letter-spacing: 0.5px; }
  .batch-no { font-size: 8px; font-weight: bold; text-align: center; padding: 1px;
    margin-bottom: 2px; }
  .batch { margin-bottom: 10px; border: 0.5px solid #DDDDDD; border-radius: 2px;
    page-break-inside: avoid; }
  .sub { font-size: 7px; font-weight: bold; padding: 3px 6px; text-transform: uppercase;
    letter-spacing: 0.3px; color: #444444; }
  .sub-head { padding: 0 10px; font-size: 7.5px; font-weight: bold; }
  .sub-row { padding: 3px 10px; font-size: 7.5px; }
  .footer { color: #888888; }`,
  });
}
