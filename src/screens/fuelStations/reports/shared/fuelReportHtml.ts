// Port of live-repo pdf/pdf-styles.ts and PdfLogo as the fuel report PDFs use them. Web renders
// each report with @react-pdf; mobile writes the same sheet as HTML for the WebView preview and
// expo-print (DocumentViewer). Labels on the sheets come from the reports dictionary, as on web.

import type { Organization } from '../../../../auth/types';
import { esc } from '../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../../components/documents/letterhead';
import { fixed2 } from './reportHelpers';

/** Web <Page size orientation>, in points for expo-print. */
export const PAGE_SIZES = {
  a4Portrait: { css: 'A4 portrait', width: 595, height: 842, size: 'A4', orientation: 'portrait' },
  a4Landscape: {
    css: 'A4 landscape',
    width: 842,
    height: 595,
    size: 'A4',
    orientation: 'landscape',
  },
  a3Portrait: { css: 'A3 portrait', width: 842, height: 1191, size: 'A3', orientation: 'portrait' },
  a3Landscape: {
    css: 'A3 landscape',
    width: 1191,
    height: 842,
    size: 'A3',
    orientation: 'landscape',
  },
} as const;

export type PageSize = keyof typeof PAGE_SIZES;

/** DocumentViewer's printSize for a page. */
export const printSize = (page: PageSize) => ({
  width: PAGE_SIZES[page].width,
  height: PAGE_SIZES[page].height,
});

/**
 * Web PdfLogo: the organization's logo, or its name when it has none; nothing when the
 * letterhead has a header image.
 */
export const logoHtml = (organization: Organization, maxWidth = 130) =>
  getLetterhead(organization).header
    ? ''
    : organization.logo_path
      ? `<img src="${esc(organization.logo_path)}" style="max-width:${maxWidth}px;max-height:70px" />`
      : `<div class="major">${esc(organization.name)}</div>`;

/** Web `value?.toLocaleString('en-US', 2 decimals) || 0`: a missing figure prints as 0. */
export const pdfFigure = (value: number | null | undefined) =>
  value === null || value === undefined ? '0' : fixed2(value);

/**
 * The page the dipping and tank stock reports share: the logo on the left; the station (major,
 * main colour), the title (main colour) and the period on the right.
 */
export const stationHeader = ({
  organization,
  mainColor,
  stationName,
  title,
  period,
}: {
  organization: Organization;
  mainColor: string;
  stationName: string;
  title: string;
  period: string;
}) => `<div class="row" style="margin-bottom:20px">
    <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${logoHtml(organization)}</div>
    <div style="flex:1;text-align:right;margin-bottom:5px">
      <div class="major" style="color:${mainColor}">${esc(stationName)}</div>
      <div class="mid" style="color:${mainColor}">${esc(title)}</div>
      <div class="mid">${esc(period)}</div>
    </div>
  </div>`;

/**
 * The HTML page: web pdf-styles (page padding 30, header 10px bold, cells 8px) plus `css`,
 * inside the organization's letterhead (web PdfPage).
 */
export function reportDocument({
  organization,
  title,
  page,
  css = '',
  body,
}: {
  organization: Organization;
  title: string;
  page: PageSize;
  css?: string;
  body: string;
}) {
  const { size, orientation } = PAGE_SIZES[page];
  const letterhead = getLetterhead(organization, size, orientation);
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>
  @page { size: ${PAGE_SIZES[page].css}; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 8px; }
  .row { display: flex; flex-direction: row; }
  .pre { white-space: pre-wrap; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { font-size: 10px; font-weight: bold; padding: 4px; text-align: left; vertical-align: top;
    word-wrap: break-word; }
  td { font-size: 8px; padding: 2px; vertical-align: top; word-wrap: break-word; }
  .num { text-align: right; }
  .center { text-align: center; }
  .bold { font-weight: bold; }
  ${css}
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>
${letterheadBody(letterhead, body)}
</body></html>`;
}
