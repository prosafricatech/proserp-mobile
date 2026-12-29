// Port of live-repo bioProduction/reports/BioReportPdf.tsx. Web renders a @react-pdf document;
// mobile writes the same sheet as HTML for the WebView preview and expo-print, laid out like the
// Salary Sheet (salarySheetHtml.ts): landscape, small type so many columns fit (A3 when there are
// very many), the heading row repeated on every page, banded rows, a coloured total row, a summary
// panel and the prepared / verified / approved lines at the end.
//
// expo-print cannot number pages from HTML, so web's per-page footer ("Organization | Title" and
// "Page 2 / 5") is printed once, after the notes, without the page number.

import type { ReportColumn, ReportTable } from '../../../api/modules/bioProduction/types';
import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../components/documents/letterhead';
import { readableDate } from '../../dashboard/format';
import { formatValue } from './formatValue';

/** Page size in points: A3 landscape past 14 columns, else A4 landscape (web Page size). */
export const reportPrintSize = (table: ReportTable) =>
  table.columns.length > 14 ? { width: 1191, height: 842 } : { width: 842, height: 595 };

type Labels = {
  printedBy: string;
  printedOn: string;
  total: string;
  summary: string;
  preparedBy: string;
  verifiedBy: string;
  approvedBy: string;
  signature: string;
};

type Props = {
  table: ReportTable;
  title: string;
  /** The filters as printed in the header: [label, value]. */
  filterLines: [string, string][];
  labelOf: (column: ReportColumn) => string;
  notes: string[];
  organization: Organization;
  userName: string;
  dict: Labels;
};

/**
 * How wide a column should be, relative to the others: the longest of its heading's longest word
 * and its values, kept within limits.
 */
const weightOf = (column: ReportColumn, index: number, table: ReportTable, label: string) => {
  const values = [...table.rows, ...(table.totals ? [table.totals] : [])].map(
    (row) => formatValue(row[column.key], column.type).length
  );
  const longestWord = Math.max(...label.split(' ').map((word) => word.length), 4);
  const content = Math.max(...values, 3);

  return Math.min(
    Math.max(Math.max(longestWord, content), index === 0 ? 9 : 5),
    index === 0 ? 30 : 22
  );
};

const hasValue = (value: unknown) => value !== undefined && value !== null && value !== '';

export function bioReportHtml({
  table,
  title,
  filterLines,
  labelOf,
  notes,
  organization,
  userName,
  dict,
}: Props) {
  const {
    main: mainColor,
    light: lightColor,
    contrast: contrastText,
  } = documentColors(organization);
  const borderColor = '#555555';

  const count = table.columns.length;
  const fontSize = count > 14 ? 6 : count > 9 ? 6.5 : 7.5;
  const pageSize = count > 14 ? 'A3 landscape' : 'A4 landscape';
  const weights = table.columns.map((column, index) =>
    weightOf(column, index, table, labelOf(column))
  );
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const columns = table.columns
    .map((_, index) => `<col style="width:${(weights[index] / sum) * 100}%" />`)
    .join('');
  const align = (column: ReportColumn) => (column.type === 'text' ? 'left' : 'right');

  const cell = (column: ReportColumn, content: string, tag: 'th' | 'td' = 'td') =>
    `<${tag} style="text-align:${align(column)}">${esc(content)}</${tag}>`;

  const heading = table.columns.map((column) => cell(column, labelOf(column), 'th')).join('');
  const rows = table.rows
    .map((row, rowIndex) => {
      const background = rowIndex % 2 === 0 ? '#FFFFFF' : lightColor;
      const weight = row.bold ? 'bold' : 'normal';
      const cells = table.columns
        .map((column) => cell(column, formatValue(row[column.key], column.type)))
        .join('');

      return `<tr style="background:${background};font-weight:${weight}">${cells}</tr>`;
    })
    .join('');
  const totals = table.totals
    ? `<tr class="total">${table.columns
        .map((column, index) =>
          cell(
            column,
            index === 0 ? dict.total : formatValue(table.totals![column.key], column.type)
          )
        )
        .join('')}</tr>`
    : '';

  // The key figures again, in the summary panel: every column that has a total, the first
  // (label) column apart.
  const summary = table.totals
    ? table.columns.slice(1).filter((column) => hasValue(table.totals![column.key]))
    : [];
  const summaryPanel = summary.length
    ? `<div class="summary-wrap">
        <div class="summary-title">${esc(dict.summary)}</div>
        ${summary
          .map(
            (column) => `<div class="summary-row">
              <div class="summary-label">${esc(labelOf(column))}</div>
              <div class="summary-amount">${esc(formatValue(table.totals![column.key], column.type))}</div>
            </div>`
          )
          .join('')}
      </div>`
    : '';

  const subtitle = filterLines
    .slice(0, 3)
    .map(([, value]) => value)
    .join('  |  ');
  const extra = filterLines
    .slice(3)
    .map(([label, value]) => `${label}: ${value}`)
    .join('  |  ');

  const signatureLine = (label: string) =>
    `<div class="signature-row">
      <div class="signature-label">${esc(label)}..........................................</div>
      <div class="signature-text">${esc(dict.signature)}..................................</div>
    </div>`;

  // Web <PdfPage size orientation='landscape'>: the organization's letterhead; PdfLogo gives
  // way to its header image.
  const letterhead = getLetterhead(organization, count > 14 ? 'A3' : 'A4', 'landscape');
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img style="max-width:110px;max-height:60px" src="${esc(organization.logo_path)}" />`
      : `<div style="font-size:12px;padding:3px">${esc(organization.name)}</div>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(`${title} ${subtitle}`)}</title>
<style>
  @page { size: ${pageSize}; margin: 16px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 8px; }
  .pre { white-space: pre-wrap; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th, td { padding: 3px; font-size: ${fontSize}px; border: 0.5px solid ${borderColor};
    white-space: pre-wrap; word-wrap: break-word; vertical-align: top; }
  th, .total td { font-weight: bold; background: ${mainColor}; color: ${contrastText}; }
  .bottom { display: flex; margin-top: 10px; align-items: flex-start; page-break-inside: avoid; }
  .summary-wrap { width: 42%; }
  .summary-title { font-size: 9px; font-weight: bold; color: ${mainColor}; margin-bottom: 3px; }
  .summary-row { display: flex; align-items: center; min-height: 15px; border-bottom: 0.5px solid #B8B8B8; }
  .summary-label { flex: 5; font-size: 8px; font-weight: bold; padding-right: 6px; }
  .summary-amount { flex: 2; font-size: 8px; font-weight: bold; text-align: right; }
  .signatures { flex: 1; margin-left: 28px; }
  .signature-row { display: flex; align-items: center; min-height: 20px; border-bottom: 0.5px solid #B8B8B8; }
  .signature-label { flex: 6; font-size: 9px; font-weight: bold; }
  .signature-text { flex: 3; font-size: 9px; font-weight: bold; text-align: left; }
  .note { font-size: 7px; font-style: italic; margin-top: 4px; }
  .footer { margin-top: 10px; font-size: 7px; color: #555555; }
  ${letterheadCss(letterhead, '16px')}
</style></head><body>${letterheadBody(
    letterhead,
    `
  <div class="header">
    <div style="width:110px">${logo}</div>
    <div style="text-align:right">
      <div style="font-size:12px;font-weight:bold;margin-bottom:2px;color:${mainColor}">${esc(title)}</div>
      <div class="pre" style="font-size:8px">${esc(subtitle)}</div>
      ${extra ? `<div class="pre" style="font-size:8px;margin-top:1px">${esc(extra)}</div>` : ''}
    </div>
  </div>
  <table>
    <colgroup>${columns}</colgroup>
    <thead><tr>${heading}</tr></thead>
    <tbody>${rows}${totals}</tbody>
  </table>
  <div class="bottom">
    ${summaryPanel}
    <div class="signatures">
      ${signatureLine(dict.preparedBy)}
      ${signatureLine(dict.verifiedBy)}
      <div class="pre" style="font-size:8px;font-style:italic;margin:6px 0">${esc(
        `${dict.printedBy}: ${userName}   |   ${dict.printedOn}: ${readableDate(undefined, true)}`
      )}</div>
      ${signatureLine(dict.approvedBy)}
    </div>
  </div>
  ${notes.map((note) => `<div class="note">${esc(note)}</div>`).join('')}
  <div class="footer pre">${esc(`${organization.name}  |  ${title}`)}</div>
`
  )}</body></html>`;
}
