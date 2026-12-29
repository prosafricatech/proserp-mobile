import type { Organization } from '../../../../auth/types';
import { documentColors, esc } from '../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../../components/documents/letterhead';

// Shared A4 shell for the procurement report PDFs. Web draws them with @react-pdf/renderer
// (pdf-styles.ts, PdfLogo); mobile writes the same layout as HTML for expo-print.

export { esc };

// A4 landscape in points, for expo-print (web <Page size='A4' orientation='landscape'>).
export const LANDSCAPE_PRINT_SIZE = { width: 842, height: 595 };

// Port of live-repo helpers reportCostCentersToShow: no cost center list when the report covers
// all of the user's cost centers (or none was picked).
export function reportCostCentersToShow<T>(selected?: T[] | null, accessible?: unknown[] | null) {
  if (!Array.isArray(selected) || selected.length === 0) return [];
  if (Array.isArray(accessible) && selected.length >= accessible.length) return [];
  return selected;
}

type Align = 'left' | 'right' | 'center';

// One labelled block of the filters row under the title (web minInfo label + value).
export const infoBlock = (label: string, value: string, color: string, flex = 1) =>
  `<div style="flex:${flex};padding:2px"><div class="min" style="color:${color}">${esc(label)}</div><div class="min">${esc(value)}</div></div>`;

// A header cell in the organization's main color (web pdfStyles.tableHeader).
export const headCell = (
  organization: Organization,
  label: string,
  { align = 'left', colspan = 1 }: { align?: Align; colspan?: number } = {}
) => {
  const { main, contrast } = documentColors(organization);
  return `<th colspan="${colspan}" style="background:${main};color:${contrast};text-align:${align}">${esc(label)}</th>`;
};

// A body cell with web's alternating white / light row colours.
export const bodyCell = (
  organization: Organization,
  index: number,
  value: string | number,
  { align = 'left', bold = false, color }: { align?: Align; bold?: boolean; color?: string } = {}
) => {
  const { light } = documentColors(organization);
  const background = index % 2 === 0 ? '#FFFFFF' : light;
  const style = [
    `background:${background}`,
    `text-align:${align}`,
    bold ? 'font-weight:bold' : '',
    color ? `color:${color}` : '',
  ]
    .filter(Boolean)
    .join(';');
  return `<td style="${style}">${esc(String(value))}</td>`;
};

// A table whose column widths follow web's flex values.
export const reportTable = (flexes: number[], head: string, body: string) => {
  const total = flexes.reduce((sum, flex) => sum + flex, 0) || 1;
  const cols = flexes.map((flex) => `<col style="width:${(flex / total) * 100}%" />`).join('');
  return `<table><colgroup>${cols}</colgroup><thead>${head}</thead><tbody>${body}</tbody></table>`;
};

export function reportDocument({
  organization,
  title,
  subtitle,
  info,
  body,
  landscape = false,
}: {
  organization: Organization;
  title: string;
  // Lines under the title (period, "As at …").
  subtitle?: string[];
  // The filters row (built with infoBlock).
  info?: string;
  body: string;
  landscape?: boolean;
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
  const content = `
  <div class="row head">
    <div style="flex:1;max-width:120px">${logo}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(title)}</div>
      ${(subtitle ?? []).map((line) => `<div class="min">${esc(line)}</div>`).join('')}
    </div>
  </div>
  ${info ? `<div class="row info">${info}</div>` : ''}
  ${body}`;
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
  .min { font-size: 8px; padding: 1px; }
  .info { margin-bottom: 10px; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { font-size: 8px; font-weight: bold; padding: 3px; word-wrap: break-word; }
  td { font-size: 7.5px; padding: 2px 3px; vertical-align: top; word-wrap: break-word; }
  .note { font-size: 8px; margin-top: 8px; }
  ${letterheadCss(letterhead, '24px')}
</style></head>
<body>${letterheadBody(letterhead, content)}</body></html>`;
}
