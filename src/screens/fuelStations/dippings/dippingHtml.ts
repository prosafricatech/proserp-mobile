// Port of live-repo fuelStation/dippings/DippingsOnScreen.tsx and DippingsPDF.tsx: one dipping
// with a reading per tank. Web shows DippingsOnScreen in its dialog and draws DippingsPDF with
// @react-pdf/renderer behind the PDF button. Mobile writes both layouts into one HTML page for
// DocumentViewer: the WebView shows the screen layout (`@media screen`), and expo-print renders
// the PDF layout (`@media print`), so the shared PDF is web's DippingsPDF. Web hardcodes these
// labels in English; they come from dictionary.fuelStations.dippings here.
//
// The screen layout follows the app theme like web's MUI one: paper and text colours, striped
// rows, and in dark mode the green (#29f096) headings web uses there (theme.type === 'dark').

import type { DippingDetail } from '../../../api/modules/fuelStations/types';
import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
  type Letterhead,
} from '../../../components/documents/letterhead';
import type { Dictionary } from '../../../i18n';
import type { Palette } from '../../../theme/palette';
import { readableDate } from '../../dashboard/format';

type DippingsText = Dictionary['fuelStations']['dippings'];

type Props = {
  dipping: DippingDetail;
  organization: Organization;
  text: DippingsText;
  /** The app theme, for the screen layout (the PDF is always black on white). */
  palette: Palette;
  isDark: boolean;
};

/**
 * Web's reading and deviation format: three decimals, '0.000' when there is none. Web's PDF only
 * formats JSON numbers (a numeric string prints as 0.000); both layouts use the on-screen rule.
 */
const quantity = (value: unknown) =>
  value != null
    ? Number(value).toLocaleString('en-US', {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      })
    : '0.000';

export function dippingHtml({ dipping, organization, text, palette, isDark }: Props) {
  const { main, light, contrast } = documentColors(organization);
  const labels = text.labels;
  const doc = text.document;
  const readings = Array.isArray(dipping.readings) ? dipping.readings : [];
  // Web DippingsPDF <PdfPage size="A4">: the PDF layout sits in the organization's letterhead.
  const letterhead = getLetterhead(organization);

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(`${doc.title} | ${organization.name}`)}</title>
<style>
  @page { size: A4; margin: 30px; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
  body { margin: 0; }
  table { width: 100%; }
  .num { text-align: right; }
  @media screen {
    .print { display: none; }
    body {
      padding: 16px;
      background: ${palette.paper};
      color: ${palette.textPrimary};
      font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif;
    }
  }
  @media print {
    .screen { display: none; }
    body { color: #000; font-family: Helvetica, Arial, sans-serif; }
  }
  .screen .head { text-align: center; margin-bottom: 24px; }
  .screen .title { font-size: 26px; margin-bottom: 6px; }
  .screen .station { font-size: 16px; font-weight: 500; }
  .screen .label { font-size: 14px; font-weight: 500; margin-bottom: 4px; }
  .screen .value { font-size: 14px; margin-bottom: 24px; }
  .screen .table {
    border-radius: 4px;
    overflow: hidden;
    margin-bottom: 24px;
    box-shadow: 0 3px 1px -2px rgba(0, 0, 0, 0.2), 0 2px 2px 0 rgba(0, 0, 0, 0.14),
      0 1px 5px 0 rgba(0, 0, 0, 0.12);
  }
  .screen table { border-collapse: collapse; }
  .screen th { font-size: 14px; font-weight: 500; padding: 12px 10px; text-align: left; }
  .screen th.num { text-align: right; }
  .screen td {
    font-size: 14px;
    padding: 12px 10px;
    border-bottom: 1px solid ${palette.divider};
  }
  .screen td.mono { font-family: Menlo, 'Roboto Mono', monospace; }
  .screen .empty { text-align: center; font-style: italic; padding: 24px 10px; }
  .screen .remarks {
    border: 1px solid ${palette.divider};
    border-radius: 4px;
    background: ${palette.background};
    padding: 8px;
  }
  .screen .remarks hr { border: 0; border-top: 1px solid ${palette.divider}; margin: 4px 0 8px; }
  .print .row { display: flex; flex-direction: row; }
  .print .major { font-size: 12px; padding: 3px; }
  .print .mid { font-size: 10px; padding: 2px; }
  .print .logo { max-width: 100%; max-height: 70px; }
  .print table { border-collapse: separate; border-spacing: 1px 0; margin-top: 15px; }
  .print th { font-size: 10px; font-weight: bold; padding: 4px; text-align: left; }
  .print td { font-size: 8px; padding: 2px; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>
  ${screenLayout({ dipping, readings, labels, doc, main, contrast, palette, isDark })}
  <div class="print">${letterheadBody(
    letterhead,
    printLayout({ dipping, readings, organization, letterhead, labels, doc, main, light, contrast })
  )}</div>
</body></html>`;
}

type Reading = DippingDetail['readings'][number];

type LayoutText = {
  labels: DippingsText['labels'];
  doc: DippingsText['document'];
};

// ---------- On screen (web DippingsOnScreen) ----------

function screenLayout({
  dipping,
  readings,
  labels,
  doc,
  main,
  contrast,
  palette,
  isDark,
}: LayoutText & {
  dipping: DippingDetail;
  readings: Reading[];
  main: string;
  contrast: string;
  palette: Palette;
  isDark: boolean;
}) {
  // Web: theme.type === 'dark' ? '#29f096' : the organization's main colour.
  const headerColor = isDark ? '#29f096' : main;
  // MUI action.hover, web's colour for the odd rows.
  const stripe = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)';
  const th = (label: string, right = false) => `<th
      class="${right ? 'num' : ''}"
      style="background:${main};color:${contrast}"
    >${esc(label)}</th>`;

  const rows = readings.length
    ? readings
        .map((reading, index) => {
          const background = index % 2 === 0 ? palette.paper : stripe;
          return `<tr style="background:${background}">
            <td>${esc(reading.tank?.name ?? '—')}</td>
            <td>${esc(reading.product?.name ?? '—')}</td>
            <td class="num mono">${esc(quantity(reading.reading))}</td>
            <td class="num mono">${esc(quantity(reading.deviation))}</td>
          </tr>`;
        })
        .join('')
    : `<tr><td colspan="4" class="empty">${esc(doc.noReadings)}</td></tr>`;

  const remarks = dipping.remarks
    ? `<div class="remarks">
        <div class="label" style="color:${headerColor};font-weight:bold">
          ${esc(labels.remarks)}
        </div>
        <hr />
        <div class="value" style="margin-bottom:0">${esc(dipping.remarks)}</div>
      </div>`
    : '';

  return `<div class="screen">
    <div class="head">
      <div class="title" style="color:${headerColor}">${esc(doc.title)}</div>
      <div class="station">${esc(dipping.station?.name ?? '')}</div>
    </div>
    <div class="label" style="color:${headerColor}">${esc(labels.asAt)}</div>
    <div class="value">${esc(readableDate(dipping.as_at, true))}</div>
    <div class="table">
      <table>
        <thead><tr>
          ${th(labels.tank)}${th(doc.product)}${th(labels.reading, true)}${th(doc.deviation, true)}
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    ${remarks}
  </div>`;
}

// ---------- PDF (web DippingsPDF) ----------

function printLayout({
  dipping,
  readings,
  organization,
  letterhead,
  labels,
  doc,
  main,
  light,
  contrast,
}: LayoutText & {
  dipping: DippingDetail;
  readings: Reading[];
  organization: Organization;
  letterhead: Letterhead;
  main: string;
  light: string;
  contrast: string;
}) {
  // Web's safe(value, fallback): the fallback for null and undefined only.
  const safe = (value: string | null | undefined, fallback: string) => value ?? fallback;
  const asAt = dipping.as_at ? readableDate(dipping.as_at, true) : doc.notAvailable;
  const th = (label: string, width: string) =>
    `<th style="width:${width};background:${main};color:${contrast}">${esc(label)}</th>`;
  // PdfLogo: the logo, or the organization's name; nothing under a letterhead header image.
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  const rows = readings.length
    ? readings
        .map((reading, index) => {
          const background = index % 2 === 0 ? '#FFFFFF' : light;
          return `<tr style="background:${background}">
            <td>${esc(safe(reading.tank?.name, doc.notAvailable))}</td>
            <td>${esc(safe(reading.product?.name, doc.notAvailable))}</td>
            <td class="num">${esc(quantity(reading.reading))}</td>
            <td class="num">${esc(quantity(reading.deviation))}</td>
          </tr>`;
        })
        .join('')
    : `<tr><td colspan="4" style="padding:10px;text-align:center">${esc(doc.noReadings)}</td></tr>`;

  return `<div class="print">
    <div class="row" style="margin-bottom:20px">
      <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${logo}</div>
      <div style="flex:1;text-align:right">
        <div class="major" style="color:${main}">${esc(doc.pdfTitle)}</div>
        <div class="mid">${esc(safe(dipping.station?.name, doc.unknownStation))}</div>
      </div>
    </div>
    <div class="row">
      <div style="flex:1;padding:2px">
        <div class="mid" style="color:${main}">${esc(labels.asAt)}</div>
        <div class="mid">${esc(asAt)}</div>
      </div>
    </div>
    <table>
      <tr>
        ${th(labels.tank, '30%')}
        ${th(doc.product, '30%')}
        ${th(labels.reading, '20%')}
        ${th(doc.deviation, '20%')}
      </tr>
      ${rows}
    </table>
    <div class="row" style="margin-top:5px">
      <div style="flex:1;padding:2px">
        <div class="mid" style="color:${main}">${esc(labels.remarks)}</div>
        <div class="mid">${esc(safe(dipping.remarks, '-'))}</div>
      </div>
    </div>
  </div>`;
}
