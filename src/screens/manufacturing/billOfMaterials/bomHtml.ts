// Port of live-repo production/boms/preview/BillOfMaterialOnScreen.jsx and BillOfMaterialPDF.jsx:
// one bill of materials as an HTML page for DocumentViewer, one builder for both. The WebView
// shows the on-screen layout (`@media screen`, web BillOfMaterialOnScreen) and expo-print renders
// the PDF layout (`@media print`, web BillOfMaterialPDF), so the shared PDF is web's PDF. Web
// hardcodes these labels in English; they come from dictionary.manufacturing.boms.document here.
//
// The screen layout follows the app theme like web's MUI one: paper and text colours, striped
// rows, and in dark mode the green (#29f096) headings web uses there (theme.type === 'dark').
// WEB-QUIRK: both layouts print an alternative's quantity in its item's unit.

import type { BillOfMaterialDetail, BomItem } from '../../../api/modules/manufacturing/types';
import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
  type Letterhead,
} from '../../../components/documents/letterhead';
import { dictionary } from '../../../i18n';
import type { Palette } from '../../../theme/palette';

const t = dictionary.manufacturing.boms.document;

// Web's heading colour on its dark screen.
const DARK_HEADER_COLOR = '#29f096';

export type BomHtmlOptions = {
  organization: Organization;
  /** The app theme, for the screen layout (the PDF is always black on white). */
  palette: Palette;
  isDark: boolean;
};

// Web formatQuantity (on screen): up to 4 decimals, '0' when there is none.
const screenQuantity = (value?: number | null) =>
  value?.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 }) || '0';

// Web's PDF prints the lines' quantities with toLocaleString(), and nothing when there is none.
const pdfQuantity = (value?: number | null) => (value != null ? value.toLocaleString('en-US') : '');

const unitOf = (item: BomItem) => item.measurement_unit?.symbol ?? '';

// a, b, c… (web String.fromCharCode(97 + index)).
const letter = (index: number) => String.fromCharCode(97 + index);

/** The BOM's document: the same page on screen and in the PDF. */
export function bomHtml(bom: BillOfMaterialDetail, options: BomHtmlOptions) {
  const { organization, palette, isDark } = options;
  const { main, contrast } = documentColors(organization);
  // MUI action.hover, web's colour for the even rows.
  const stripe = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)';
  // Web BillOfMaterialPDF <PdfPage size="A4">: the PDF layout sits in the organization's
  // letterhead.
  const letterhead = getLetterhead(organization);

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(t.pdfTitle)}</title>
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
  .screen .title { font-size: 24px; margin-bottom: 8px; }
  .screen .number { font-size: 16px; font-weight: bold; }
  .screen .grid { display: flex; flex-wrap: wrap; margin: 0 -8px 8px; }
  .screen .cell { flex: 1 1 100%; max-width: 100%; padding: 8px; }
  @media screen and (min-width: 600px) {
    .screen .cell { flex-basis: 50%; max-width: 50%; }
  }
  @media screen and (min-width: 900px) {
    .screen .cell { flex-basis: 33.33%; max-width: 33.33%; }
  }
  .screen .label { font-size: 14px; font-weight: 500; margin-bottom: 4px; }
  .screen .value { font-size: 15px; }
  .screen .mono { font-family: Menlo, 'Roboto Mono', monospace; }
  .screen hr { border: 0; border-top: 1px solid ${palette.divider}; margin: 16px 0 24px; }
  .screen .section { font-size: 18px; text-align: center; margin-bottom: 16px; }
  .screen .table {
    border-radius: 4px;
    overflow: hidden;
    margin-bottom: 24px;
    box-shadow: 0 3px 1px -2px rgba(0, 0, 0, 0.2), 0 2px 2px 0 rgba(0, 0, 0, 0.14),
      0 1px 5px 0 rgba(0, 0, 0, 0.12);
  }
  .screen table { border-collapse: collapse; }
  .screen th {
    background: ${main};
    color: ${contrast};
    font-size: 14px;
    font-weight: 500;
    padding: 12px 10px;
    text-align: left;
  }
  .screen th.num { text-align: right; }
  .screen td {
    font-size: 14px;
    padding: 12px 10px;
    border-bottom: 1px solid ${palette.divider};
    vertical-align: top;
  }
  .screen tr.line { background: ${palette.paper}; }
  .screen tbody tr.line:nth-of-type(even) { background: ${stripe}; }
  .screen tr.alternatives td {
    background: ${palette.background};
    border-bottom: none;
    padding: 8px 10px 8px 26px;
    font-size: 14px;
    font-weight: 500;
  }
  .screen td.alternative { font-style: italic; }
  .screen td.letter { padding-left: 42px; }
  .screen tr.spacer td { border-bottom: none; padding: 8px; }
  .screen td.empty {
    text-align: center;
    padding: 32px 10px;
    color: ${palette.textSecondary};
  }
  .screen .description {
    margin-top: 16px;
    padding: 16px;
    border-radius: 4px;
    background: ${palette.background};
  }
  .screen .description .value { line-height: 1.6; }
  .print .row { display: flex; flex-direction: row; }
  .print .major { font-size: 12px; padding: 3px; }
  .print .mid { font-size: 10px; padding: 2px; }
  .print .min { font-size: 8px; padding: 1px; }
  .print .logo { max-width: 100%; max-height: 70px; }
  .print .items { min-height: 150px; margin-bottom: 50px; }
  .print table { border-collapse: separate; border-spacing: 1px 0; }
  .print th { font-size: 10px; font-weight: bold; padding: 4px; text-align: left; }
  .print td { font-size: 8px; padding: 2px; }
  .print .footer { text-align: center; font-size: 9px; margin-top: 12px; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>
  ${screenLayout(bom, { headerColor: isDark ? DARK_HEADER_COLOR : main })}
  <div class="print">${letterheadBody(letterhead, printLayout(bom, organization, letterhead))}</div>
</body></html>`;
}

// ---------- On screen (web BillOfMaterialOnScreen) ----------

function screenLayout(bom: BillOfMaterialDetail, { headerColor }: { headerColor: string }) {
  const items = bom.items ?? [];
  const alternativeCount = items.reduce(
    (total, item) => total + (item.alternatives?.length || 0),
    0
  );

  const cell = (label: string, value: string, valueClass = '') => `
    <div class="cell">
      <div class="label" style="color:${headerColor}">${esc(label)}</div>
      <div class="value ${valueClass}">${esc(value)}</div>
    </div>`;

  const rows = items.length
    ? items
        .map((item, index) => {
          const alternatives = item.alternatives ?? [];
          const alternativeRows = alternatives.length
            ? `<tr class="alternatives">
                <td colspan="3" style="color:${headerColor}">${esc(t.alternativeOptions)}</td>
              </tr>
              ${alternatives
                .map(
                  (alternative, alternativeIndex) => `<tr class="line">
                    <td class="alternative letter">${esc(letter(alternativeIndex))}.</td>
                    <td class="alternative">${esc(alternative.product?.name ?? '')}</td>
                    <td class="num mono alternative">
                      ${esc(`${screenQuantity(alternative.quantity)} ${unitOf(item)}`)}
                    </td>
                  </tr>`
                )
                .join('')}
              <tr class="spacer"><td colspan="3"></td></tr>`
            : '';

          return `<tr class="line">
              <td>${index + 1}</td>
              <td>${esc(item.product?.name ?? '')}</td>
              <td class="num mono">${esc(`${screenQuantity(item.quantity)} ${unitOf(item)}`)}</td>
            </tr>
            ${alternativeRows}`;
        })
        .join('')
    : `<tr><td colspan="3" class="empty">${esc(t.noInputMaterials)}</td></tr>`;

  const description = bom.description
    ? `<div class="description">
        <div class="label" style="color:${headerColor}">${esc(t.description)}</div>
        <div class="value">${esc(bom.description)}</div>
      </div>`
    : '';

  return `<div class="screen">
    <div class="head">
      <div class="title" style="color:${headerColor}">${esc(t.title)}</div>
      <div class="number">${esc(bom.bomNo)}</div>
    </div>
    <div class="grid">
      ${cell(t.outputProduct, bom.product?.name ?? '')}
      ${cell(
        t.outputQuantity,
        `${screenQuantity(bom.quantity)} ${bom.measurement_unit?.symbol ?? ''}`,
        'mono'
      )}
      ${cell(t.totalInputItems, String(items.length))}
    </div>
    <hr />
    <div class="section" style="color:${headerColor}">${esc(t.inputMaterials)}</div>
    <div class="table">
      <table>
        <thead><tr>
          <th style="width:8%">${esc(t.serialNo)}</th>
          <th>${esc(t.inputProduct)}</th>
          <th class="num">${esc(t.quantityRequired)}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="grid">
      ${cell(t.totalAlternativeOptions, String(alternativeCount))}
      ${cell(t.createdBy, bom.creator?.name ?? '')}
    </div>
    ${description}
  </div>`;
}

// ---------- PDF (web BillOfMaterialPDF) ----------

function printLayout(
  bom: BillOfMaterialDetail,
  organization: Organization,
  letterhead: Letterhead
) {
  const { main, light, contrast } = documentColors(organization);
  const th = (label: string, width: number, align = 'left') =>
    `<th style="width:${width}%;text-align:${align};background:${main};color:${contrast}">${esc(label)}</th>`;
  // PdfLogo: the logo, or the organization's name; nothing under a letterhead header image.
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  const rows = (bom.items ?? [])
    .map((item, index) => {
      const background = index % 2 === 0 ? '#FFFFFF' : light;
      const alternatives = item.alternatives ?? [];
      const alternativeRows = alternatives.length
        ? `<tr><td></td>${th(t.alternativeInputProducts, 75, 'center')}${th(t.quantity, 20)}</tr>
          ${alternatives
            .map((alternative, alternativeIndex) => {
              const shade = alternativeIndex % 2 === 0 ? '#FFFFFF' : light;
              return `<tr>
                <td></td>
                <td style="background:${shade}">${esc(alternative.product?.name ?? '')}</td>
                <td class="num" style="background:${shade}">
                  ${esc(`${pdfQuantity(alternative.quantity)} ${unitOf(item)}`)}
                </td>
              </tr>`;
            })
            .join('')}
          <tr><td colspan="3" style="height:10px"></td></tr>`
        : '';

      return `<tr>
          <td style="background:${background}">${index + 1}</td>
          <td style="background:${background}">${esc(item.product?.name ?? '')}</td>
          <td class="num" style="background:${background}">
            ${esc(`${pdfQuantity(item.quantity)} ${unitOf(item)}`)}
          </td>
        </tr>
        ${alternativeRows}`;
    })
    .join('');

  return `<div class="print">
    <div class="row" style="margin-bottom:20px">
      <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${logo}</div>
      <div style="flex:1;text-align:right">
        <div class="major" style="color:${main}">${esc(t.pdfTitle)}</div>
        <div class="mid">${esc(bom.bomNo)}</div>
      </div>
    </div>
    <div class="row" style="margin-bottom:10px">
      <div style="flex:0.8;padding:0.5px">
        <div class="major" style="color:${main}">${esc(t.outputProduct)}</div>
        <div class="mid">${esc(bom.product?.name ?? '')}</div>
      </div>
      <div style="flex:0.2;padding:0.5px">
        <div class="major" style="color:${main}">${esc(t.quantity)}</div>
        <div class="mid">${esc(`${bom.quantity ?? ''} ${bom.measurement_unit?.symbol ?? ''}`)}</div>
      </div>
    </div>
    <div class="items">
      <table>
        <tr>${th(t.serialNo, 5)}${th(t.inputProducts, 75)}${th(t.quantity, 20)}</tr>
        ${rows}
      </table>
    </div>
    <div class="row" style="margin-bottom:10px">
      <div style="flex:1;padding:0.5px">
        <div class="min" style="color:${main}">${esc(t.createdBy)}</div>
        <div class="min">${esc(bom.creator?.name ?? '')}</div>
      </div>
    </div>
    ${letterhead.footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'}
  </div>`;
}
