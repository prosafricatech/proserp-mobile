import type { Organization } from '../../../../auth/types';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
  type PageOrientation,
  type PageSize as LetterheadPageSize,
} from '../../../../components/documents/letterhead';
import { escapeHtml } from '../../../../lib/files/share';
import { reportColors } from './reportHelpers';

// PDF shell for the store reports. Web draws them with @react-pdf/renderer (pdf-styles.ts,
// PdfLogo); mobile writes the same layout as HTML that expo-print turns into a PDF. The
// report text stays in English where web hardcodes it.

export const esc = escapeHtml;

type Align = 'left' | 'right' | 'center';

export type PageSize = 'A4' | 'A4 landscape' | 'A3 landscape';

// One labelled block of the info row under the title (web minInfo label + value).
export const infoBlock = (label: string, value: string, color: string, flex = 1) =>
  `<div style="flex:${flex};padding:2px"><div class="min" style="color:${color}">${esc(
    label
  )}</div><div class="min">${esc(value)}</div></div>`;

// Header cell in the organization's colors (web pdfStyles.tableHeader).
export const headCell = (
  organization: Organization,
  label: string,
  {
    align = 'left',
    colspan = 1,
    light = false,
  }: { align?: Align; colspan?: number; light?: boolean } = {}
) => {
  const { main, light: lightColor, contrast } = reportColors(organization);
  const style = light
    ? `background:${lightColor};color:#000;font-size:8px;padding:2px;text-align:${align}`
    : `background:${main};color:${contrast};text-align:${align}`;
  return `<th colspan="${colspan}" style="${style}">${esc(label)}</th>`;
};

// Body cell with web's alternating white / light row colors (web pdfStyles.tableCell).
export const bodyCell = (
  organization: Organization,
  index: number,
  value: string | number,
  { align = 'left', bold = false }: { align?: Align; bold?: boolean } = {}
) => {
  const { light } = reportColors(organization);
  const background = index % 2 === 0 ? '#FFFFFF' : light;
  return `<td style="background:${background};text-align:${align}${
    bold ? ';font-weight:bold' : ''
  }">${esc(String(value))}</td>`;
};

// Total row cell in the organization's main color.
export const totalCell = (
  organization: Organization,
  value: string | number,
  {
    align = 'left',
    colspan = 1,
    bold = true,
  }: { align?: Align; colspan?: number; bold?: boolean } = {}
) => {
  const { main, contrast } = reportColors(organization);
  return `<td colspan="${colspan}" style="background:${main};color:${contrast};text-align:${align}${
    bold ? ';font-weight:bold' : ''
  }">${esc(String(value))}</td>`;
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
  lines,
  info,
  body,
  size = 'A4',
}: {
  organization: Organization;
  title: string;
  // Lines under the title with their web pdf style (midInfo / minInfo).
  lines: { text: string; style: 'mid' | 'min' }[];
  // The info row (built with infoBlock).
  info: string;
  body: string;
  size?: PageSize;
}) {
  const { main } = reportColors(organization);
  // Web PdfPage: the organization's letterhead for the report's page size.
  const [paper, orientation = 'portrait'] = size.split(' ') as [
    LetterheadPageSize,
    PageOrientation?,
  ];
  const letterhead = getLetterhead(organization, paper, orientation);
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
      ${lines.map((line) => `<div class="${line.style}">${esc(line.text)}</div>`).join('')}
    </div>
  </div>
  <div class="row info">${info}</div>
  ${body}`;
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @page { size: ${size}; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .head { margin-bottom: 20px; align-items: flex-start; }
  .logo { max-width: 120px; max-height: 70px; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .info { margin-top: 10px; margin-bottom: 10px; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { font-size: 10px; font-weight: bold; padding: 4px; word-wrap: break-word; }
  td { font-size: 8px; padding: 2px; vertical-align: top; word-wrap: break-word; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>${letterheadBody(letterhead, content)}</body></html>`;
}
