import type { Organization } from '../../../../auth/types';
import { documentColors, esc } from '../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../../components/documents/letterhead';

// Shared A4 shell for the POS report PDFs. Web draws them with @react-pdf/renderer
// (PdfPage, pdf-styles.ts, PdfLogo, PageFooter); mobile writes the same layout as HTML, shown in a
// WebView on screen and turned into a PDF by expo-print.

export { documentColors, esc };

// A4 landscape in points, for expo-print (web <Page size='A4' orientation='landscape'>).
export const LANDSCAPE_PRINT_SIZE = { width: 842, height: 595 };

type Align = 'left' | 'right' | 'center';

export type CellOptions = {
  align?: Align;
  bold?: boolean;
  color?: string;
  background?: string;
  colspan?: number;
  // Extra inline CSS (font size, padding …).
  style?: string;
};

const cellStyle = ({ align, bold, color, background, style }: CellOptions) =>
  [
    background ? `background:${background}` : '',
    align ? `text-align:${align}` : '',
    bold ? 'font-weight:bold' : '',
    color ? `color:${color}` : '',
    style ?? '',
  ]
    .filter(Boolean)
    .join(';');

// A header cell in the organization's main color (web pdfStyles.tableHeader).
export const th = (organization: Organization, label: string, options: CellOptions = {}) => {
  const { main, contrast } = documentColors(organization);
  return `<th colspan="${options.colspan ?? 1}" style="${cellStyle({
    background: main,
    color: contrast,
    align: 'left',
    ...options,
  })}">${esc(label)}</th>`;
};

// A body cell (web pdfStyles.tableCell).
export const td = (value: string | number, options: CellOptions = {}) =>
  `<td colspan="${options.colspan ?? 1}" style="${cellStyle(options)}">${esc(String(value))}</td>`;

// Web's alternating row colours: white, then the organization's light colour.
export const rowBackground = (organization: Organization, index: number) =>
  index % 2 === 0 ? '#FFFFFF' : documentColors(organization).light;

// A table whose column widths follow web's flex values.
export const table = (
  flexes: number[],
  head: string,
  body: string,
  { width = '100%', className = '' }: { width?: string; className?: string } = {}
) => {
  const total = flexes.reduce((sum, flex) => sum + flex, 0) || 1;
  const cols = flexes.map((flex) => `<col style="width:${(flex / total) * 100}%" />`).join('');
  return `<table class="${className}" style="width:${width}"><colgroup>${cols}</colgroup>${
    head ? `<thead>${head}</thead>` : ''
  }<tbody>${body}</tbody></table>`;
};

// One labelled block of an info row (web minInfo label in the main colour, then the value).
export const infoBlock = (organization: Organization, label: string, value: string, flex = 1) =>
  `<div style="flex:${flex};padding:0.5px"><div class="min" style="color:${
    documentColors(organization).main
  }">${esc(label)}</div><div class="min">${esc(value)}</div></div>`;

// A row of infoBlocks.
export const infoRow = (blocks: string[], marginBottom = 10) =>
  `<div class="row" style="margin-bottom:${marginBottom}px">${blocks.join('')}</div>`;

export function posReportDocument({
  organization,
  title,
  subtitle,
  body,
  landscape = false,
  withFooter = false,
  baseFontSize,
}: {
  organization: Organization;
  title: string;
  // Lines under the title (period, "As at …").
  subtitle?: string[];
  body: string;
  landscape?: boolean;
  // Web PageFooter: "Powered by: proserp.co.tz".
  withFooter?: boolean;
  // Overrides the table text size (web shrinks wide tables).
  baseFontSize?: number;
}) {
  const { main } = documentColors(organization);
  // Web PdfPage: the organization's letterhead (A4, landscape when the report is).
  const letterhead = getLetterhead(organization, 'A4', landscape ? 'landscape' : 'portrait');
  // Web PdfLogo: nothing when the letterhead has a header image.
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;
  // Web PageFooter: nothing when the letterhead has a footer image.
  const footer =
    withFooter && !letterhead.footer ? '<div class="footer">Powered by: proserp.co.tz</div>' : '';
  const content = `
  <div class="row head">
    <div style="flex:1;max-width:120px">${logo}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(title)}</div>
      ${(subtitle ?? []).map((line) => `<div class="min">${esc(line)}</div>`).join('')}
    </div>
  </div>
  ${body}
  ${footer}`;
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @page { size: A4${landscape ? ' landscape' : ''}; margin: 24px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .head { margin-bottom: 20px; align-items: flex-start; }
  .logo { max-width: 120px; max-height: 70px; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .section { margin-top: 10px; }
  table { border-collapse: separate; border-spacing: 1px 0; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { font-size: ${baseFontSize ?? 8}px; font-weight: bold; padding: 3px; word-wrap: break-word; }
  td { font-size: ${baseFontSize ?? 7.5}px; padding: 2px 3px; vertical-align: top; word-wrap: break-word; }
  .note { font-size: 8px; margin-top: 8px; }
  .footer { text-align: center; font-size: 9px; margin-top: 12px; }
  ${letterheadCss(letterhead, '24px')}
</style></head>
<body>${letterheadBody(letterhead, content)}</body></html>`;
}
