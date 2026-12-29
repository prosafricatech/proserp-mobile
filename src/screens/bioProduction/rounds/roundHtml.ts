// Port of live-repo bioProduction/rounds/RoundPdfDocument.tsx: a daily record on an A4 page.
// Web draws it with @react-pdf/renderer; mobile writes the same layout as HTML, shown in
// DocumentViewer and turned into a PDF by expo-print. Unlike the requisition documents, web takes
// every label here from the dictionary, so this builder does too.

import type { RoundRecord } from '../../../api/modules/bioProduction/types';
import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../components/documents/letterhead';
import { readableDate } from '../../dashboard/format';
import {
  recordFacts,
  recordTable,
  type InputTypeLabels,
  type ReadingLabels,
  type RoundsText,
} from './roundTable';

type Props = {
  record: RoundRecord;
  text: RoundsText;
  inputTypes: InputTypeLabels;
  readings: ReadingLabels;
  organization: Organization;
  userName?: string;
  /** The total line shown under the lines (RoundView builds it). */
  total: string;
};

export function roundHtml({
  record,
  text,
  inputTypes,
  readings,
  organization,
  userName,
  total,
}: Props) {
  // Web falls back to a dark blue main colour for this document.
  const { light, contrast } = documentColors(organization);
  const main = organization.settings?.main_color || '#1C2B3A';
  const { head, rows, numeric } = recordTable(record, text, readings);
  const flex = head.length > 5 ? [1.5, 1.2, 1, 0.9, 0.9, 1.1] : [1.6, 1.4, 1.2, 1, 1];
  const flexTotal = flex.slice(0, head.length).reduce((sum, value) => sum + value, 0);
  const width = (index: number) => `${((flex[index] ?? 1) / flexTotal) * 100}%`;
  const align = (index: number) => (numeric[index] ? 'right' : 'left');

  // Web <PdfPage size='A4'>: the organization's letterhead; PdfLogo gives way to its header.
  const letterhead = getLetterhead(organization);
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  const facts = recordFacts(record, text, inputTypes)
    .map(
      ([label, value]) =>
        `<tr><td class="mid fact">${esc(label)}</td><td class="mid">${esc(value)}</td></tr>`
    )
    .join('');

  const headCells = head
    .map((title, index) => {
      const style = [
        `background:${main}`,
        `color:${contrast}`,
        `width:${width(index)}`,
        `text-align:${align(index)}`,
      ].join(';');

      return `<th style="${style}">${esc(title)}</th>`;
    })
    .join('');
  const bodyRows = rows
    .map(
      (cells, rowIndex) =>
        `<tr style="background:${rowIndex % 2 === 0 ? '#FFFFFF' : light}">${cells
          .map((cell, index) => `<td style="text-align:${align(index)}">${esc(cell)}</td>`)
          .join('')}</tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(record.recordNo)}</title>
<style>
  @page { size: A4; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .head { display: flex; flex-direction: row; align-items: flex-start; margin-bottom: 16px; }
  .logo { max-width: 120px; max-height: 70px; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .facts { margin-bottom: 12px; border-collapse: collapse; }
  .fact { width: 110px; font-weight: bold; }
  table.lines { width: 100%; border-collapse: collapse; }
  table.lines th { font-size: 9px; font-weight: bold; padding: 4px; }
  table.lines td { font-size: 8px; padding: 3px 4px; vertical-align: top; }
  table.lines tr { page-break-inside: avoid; }
  .total { font-size: 10px; margin-top: 10px; text-align: right; font-weight: bold; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>${letterheadBody(
    letterhead,
    `
  <div class="head">
    <div style="flex:1;max-width:120px">${logo}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(record.recordNo)}</div>
      <div class="min">${esc(text.messages.printedBy)}: ${esc(userName ?? '')}</div>
      <div class="min">${esc(text.messages.printedOn)}: ${esc(readableDate(undefined, true))}</div>
    </div>
  </div>
  <table class="facts">${facts}</table>
  <table class="lines">
    <tr>${headCells}</tr>
    ${bodyRows}
  </table>
  <div class="total">${esc(total)}</div>
`
  )}</body></html>`;
}
