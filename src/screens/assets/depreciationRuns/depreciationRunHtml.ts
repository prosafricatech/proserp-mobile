// Port of live-repo assets/depreciationRuns/DepreciationRunPDF.tsx: the logo with "Depreciation
// Run" and the period; the narration, who printed it and when; the entries with their total; the
// journals posted; the page footer. The labels stay in English like the web PDF. Web numbers
// every page ("Page x of y"); expo-print cannot number pages from HTML, so the page numbers are
// left out.

import type { DepreciationRunDetail } from '../../../api/modules/assets/depreciationRuns/services';
import type { Organization } from '../../../auth/types';
import { documentColors, documentShell, esc } from '../../../components/documents/documentHtml';
import { getLetterhead } from '../../../components/documents/letterhead';
import { readableDate } from '../../dashboard/format';
import { fmt, periodLabel, sumAmounts } from './depreciationRunFormat';

// Web column widths: Code, Asset, Category, Cost Center, Charge, Accum. After, NBV After.
const ENTRY_WIDTHS = ['8%', '26%', '16%', '14%', '12%', '12%', '12%'];
const ENTRY_HEADERS = [
  'Code',
  'Asset',
  'Category',
  'Cost Center',
  'Charge',
  'Accum. After',
  'NBV After',
];

// Web column widths: Cost Center, Debit, Credit, Amount.
const JOURNAL_WIDTHS = ['25%', '27%', '27%', '21%'];
const JOURNAL_HEADERS = ['Cost Center', 'Debit', 'Credit', 'Amount'];

// Web's minInfo label (in the main colour) over its value.
const labelled = (label: string, value: string, flex: number, color: string) =>
  `<div style="flex:${flex};padding:2px">
    <div class="min" style="color:${color}">${esc(label)}</div>
    <div class="min">${esc(value)}</div>
  </div>`;

export function depreciationRunHtml(
  run: DepreciationRunDetail,
  organization: Organization,
  printedBy?: string | null
) {
  const { main, light, contrast } = documentColors(organization);
  const entries = run.entries ?? [];
  const journals = run.journals ?? [];
  const totalCharge = sumAmounts(entries, (entry) => entry.depreciation_amount);

  const headerRow = (labels: string[], widths: string[]) =>
    `<tr>${labels
      .map(
        (label, index) =>
          `<th style="background:${main};color:${contrast};width:${widths[index]}">${esc(label)}</th>`
      )
      .join('')}</tr>`;

  // Odd rows on the light colour, like web.
  const cell = (value: string, index: number, numeric = false) =>
    `<td${numeric ? ' class="num"' : ''} style="background:${index % 2 !== 0 ? light : '#FFFFFF'}">${esc(value)}</td>`;

  const entryRows = entries
    .map((entry, index) => {
      const asset = entry.asset_detail;
      const product = asset?.product_item?.product;
      return `<tr>
        ${cell(asset?.code ?? '', index)}
        ${cell(product?.name ?? '', index)}
        ${cell(product?.category?.name ?? '', index)}
        ${cell(asset?.cost_center?.name || '-', index)}
        ${cell(fmt(entry.depreciation_amount), index, true)}
        ${cell(fmt(entry.accumulated_depreciation_after), index, true)}
        ${cell(fmt(entry.net_book_value_after), index, true)}
      </tr>`;
    })
    .join('');

  const totalCell = `background:${main};color:${contrast};font-weight:bold`;
  const totalRow = `<tr>
    <td colspan="4" style="${totalCell}">Total</td>
    <td class="num" style="${totalCell}">${esc(fmt(totalCharge))}</td>
    <td style="background:${main}"></td>
    <td style="background:${main}"></td>
  </tr>`;

  const journalRows = journals
    .map((journal, index) => {
      const costCenters = journal.cost_centers?.length
        ? journal.cost_centers.map((costCenter) => costCenter.name).join(', ')
        : '-';
      return `<tr>
        ${cell(costCenters, index)}
        ${cell(journal.debit_ledger?.name ?? '', index)}
        ${cell(journal.credit_ledger?.name ?? '', index)}
        ${cell(fmt(journal.amount), index, true)}
      </tr>`;
    })
    .join('');

  const body = `
  <div class="row" style="margin-top:10px;margin-bottom:10px">
    ${labelled('Narration', run.narration || '-', 2, main)}
    ${labelled('Printed By', printedBy ?? '', 1, main)}
    ${labelled('Printed On', readableDate(undefined, true), 1, main)}
  </div>
  <table>
    ${headerRow(ENTRY_HEADERS, ENTRY_WIDTHS)}
    ${entryRows}
    ${totalRow}
  </table>
  <div style="margin-top:16px">
    <div class="major" style="color:${main}">Journals Posted</div>
  </div>
  <table>
    ${headerRow(JOURNAL_HEADERS, JOURNAL_WIDTHS)}
    ${journalRows}
  </table>
  ${
    // Web PageFooter: nothing when the letterhead has a footer image.
    getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'
  }`;

  return documentShell({
    organization,
    title: 'Depreciation Run',
    number: periodLabel(run.period_start),
    body,
    // Web prints "Printed By / On" beside the narration (above) and has no closing block.
    withPrintFooter: false,
  });
}
