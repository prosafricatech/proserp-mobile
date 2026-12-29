import type { Organization } from '../../auth/types';
import { documentColors, esc } from '../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
  type PageOrientation,
} from '../../components/documents/letterhead';

// Shared pieces of the HR react-pdf documents (LeaveRequestPDF, LoanRequestPDF,
// LoanStatementPDF): logo + title header, label/value fields, striped tables, summary tiles
// and signature lines. Mobile writes them as HTML for the WebView and expo-print.

export const hrColors = documentColors;

export const hrField = (organization: Organization, label: string, lines: string[], flex = 1) =>
  `<div style="flex:${flex}"><div class="min" style="color:${hrColors(organization).main}">${esc(label)}</div>${lines
    .map((line) => `<div class="min">${esc(line)}</div>`)
    .join('')}</div>`;

export const hrRow = (cells: string[], marginBottom = 14) =>
  `<div class="row" style="margin-bottom:${marginBottom}px">${cells.join('')}</div>`;

export type HrColumn = { label: string; flex?: number; right?: boolean };

export function hrTable(
  organization: Organization,
  columns: HrColumn[],
  rows: string[][],
  cellStyle = ''
) {
  const { main, light, contrast } = hrColors(organization);
  const head = columns
    .map(
      (column) =>
        `<div class="th" style="flex:${column.flex ?? 1};background:${main};color:${contrast};${column.right ? 'text-align:right' : ''}">${esc(column.label)}</div>`
    )
    .join('');
  const body = rows
    .map(
      (row, index) =>
        `<div class="row">${row
          .map(
            (value, cell) =>
              `<div class="td" style="flex:${columns[cell].flex ?? 1};background:${index % 2 === 0 ? '#FFFFFF' : light};${columns[cell].right ? 'text-align:right;' : ''}${cellStyle}">${esc(value)}</div>`
          )
          .join('')}</div>`
    )
    .join('');
  return `<div class="row">${head}</div>${body}`;
}

export const hrTiles = (organization: Organization, tiles: { label: string; value: string }[]) =>
  tiles.length
    ? `<div class="row" style="margin-bottom:16px">${tiles
        .map(
          (tile) =>
            `<div style="flex:1;border:1px solid ${hrColors(organization).light};padding:6px;margin-right:6px"><div style="font-size:8px;color:#666666">${esc(tile.label)}</div><div style="font-size:11px;font-weight:bold;margin-top:2px">${esc(tile.value)}</div></div>`
        )
        .join('')}</div>`
    : '';

export const hrHeading = (text: string, marginBottom = 6) =>
  `<div style="font-size:12px;font-weight:bold;margin-bottom:${marginBottom}px">${esc(text)}</div>`;

export const hrNote = (text: string, color = '#666666', marginBottom = 20, size = 9) =>
  `<div style="font-size:${size}px;color:${color};margin-bottom:${marginBottom}px">${esc(text)}</div>`;

export const hrSignatures = (labels: string[], dateLine: string) =>
  `<div style="display:flex;flex-wrap:wrap;margin-top:30px">${labels
    .map(
      (label) =>
        `<div style="width:48%;margin-right:2%;margin-bottom:24px"><div style="height:28px"></div><div style="border-bottom:1px solid #000;margin-bottom:4px"></div><div class="min">${esc(label)}</div><div class="min" style="margin-top:16px">${esc(dateLine)}</div></div>`
    )
    .join('')}</div>`;

export function hrDocument({
  organization,
  documentTitle,
  heading,
  body,
  orientation = 'portrait',
  withFooter = false,
}: {
  organization: Organization;
  documentTitle: string;
  heading: string;
  body: string;
  /** Web <PdfPage size='A4' orientation>. */
  orientation?: PageOrientation;
  /** Web <PageFooter />: "Powered by", unless the letterhead has a footer image. */
  withFooter?: boolean;
}) {
  const { main } = hrColors(organization);
  const letterhead = getLetterhead(organization, 'A4', orientation);
  // Web PdfLogo: nothing when the letterhead has a header image.
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img style="max-width:120px;max-height:70px" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(documentTitle)}</title>
<style>
  @page { size: A4${orientation === 'landscape' ? ' landscape' : ''}; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .major { font-size: 12px; padding: 3px; }
  .min { font-size: 8px; padding: 1px; }
  .th { font-size: 10px; font-weight: bold; padding: 4px; }
  .td { font-size: 8px; padding: 2px; }
  ${letterheadCss(letterhead, '30px')}
</style></head><body>${letterheadBody(
    letterhead,
    `
  <div class="row" style="margin-bottom:20px">
    <div style="flex:1">${logo}</div>
    <div style="flex:1;text-align:right"><div class="major" style="color:${main}">${esc(heading)}</div></div>
  </div>
  ${body}
  ${withFooter && !letterhead.footer ? '<div style="text-align:center;font-size:9px;margin-top:12px">Powered by: proserp.co.tz</div>' : ''}
`
  )}</body></html>`;
}
