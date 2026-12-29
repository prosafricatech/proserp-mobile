import type { Organization } from '../../auth/types';
import { escapeHtml } from '../../lib/files/share';
import { readableDate } from '../../screens/dashboard/format';
import { getLetterhead, letterheadBody, letterheadCss, type Letterhead } from './letterhead';

// Shared A4 shell for requisition documents. Web draws them with @react-pdf/renderer
// (pdf-styles.ts, PdfLogo, PageFooter); mobile writes the same layout as HTML, shown in a
// WebView on screen and turned into a PDF by expo-print. Labels stay in English like web.

export const esc = escapeHtml;

export const documentColors = (organization: Organization) => ({
  main: organization.settings?.main_color || '#2113AD',
  light: organization.settings?.light_color || '#bec5da',
  contrast: organization.settings?.contrast_text || '#FFFFFF',
});

export const money = (value: number, currency?: string) => {
  try {
    return value.toLocaleString('en-US', { style: 'currency', currency: currency || 'USD' });
  } catch {
    return `${currency ?? ''} ${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`.trim();
  }
};

// Web's toLocaleString('en-US', { currency }) without style: just a grouped number.
export const plain = (value: number) => value.toLocaleString('en-US');

export const info = (label: string, value: string, color: string) =>
  `<div class="info"><div class="min" style="color:${color}">${esc(label)}</div><div class="min">${esc(value)}</div></div>`;

// Web PdfLogo: nothing when the letterhead has a header image.
const logo = (organization: Organization, letterhead: Letterhead) =>
  letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

export function documentShell({
  organization,
  title,
  number,
  subtitle,
  watermark,
  body,
  printedBy,
  withPrintFooter = true,
}: {
  organization: Organization;
  title: string;
  number: string;
  // A small line under the number (e.g. PaymentPDF's "Ref: …").
  subtitle?: string;
  watermark?: string;
  body: string;
  printedBy?: string;
  // ImprestRetirementPDF has no "Printed By / On" block and no page footer.
  withPrintFooter?: boolean;
}) {
  const { main } = documentColors(organization);
  const letterhead = getLetterhead(organization);
  const content = `
  ${watermark ? `<div class="watermark">${esc(watermark)}</div>` : ''}
  <div class="row head">
    <div style="flex:1">${logo(organization, letterhead)}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(title)}</div>
      <div class="mid">${esc(number)}</div>
      ${subtitle ? `<div class="min">${esc(subtitle)}</div>` : ''}
    </div>
  </div>
  ${body}
  ${
    withPrintFooter
      ? `<div class="row printed">
    <div class="info row"><span class="min" style="color:${main}">Printed By:</span>&nbsp;<span class="min">${esc(printedBy || '-')}</span></div>
    <div class="info row"><span class="min" style="color:${main}">Printed On:</span>&nbsp;<span class="min">${esc(readableDate(undefined, true))}</span></div>
  </div>
  ${letterhead.footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'}`
      : ''
  }`;
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @page { size: A4; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .head { margin-bottom: 20px; align-items: flex-start; }
  .logo { max-width: 130px; max-height: 70px; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .info { flex: 1; padding: 0.5px; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; }
  th { font-size: 10px; font-weight: bold; padding: 4px; text-align: left; }
  td { font-size: 8px; padding: 2px; vertical-align: top; }
  .num { text-align: right; }
  .items { min-height: 230px; }
  .totals td { font-size: 9px; padding: 3px; }
  .remark { font-style: italic; font-weight: 300; }
  .printed { margin-top: 30px; border-bottom: 1px solid #000; }
  .footer { text-align: center; font-size: 9px; margin-top: 12px; }
  .watermark { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
    opacity: 0.5; font-size: 48px; font-weight: bold; color: #CCCCCC; pointer-events: none; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>${letterheadBody(letterhead, content)}</body></html>`;
}

type Line = {
  quantity?: number;
  rate?: number;
  vat_percentage?: number;
  measurement_unit?: { symbol?: string };
  relatableNo?: string;
  remarks?: string | null;
  vendors?: { id?: number; name?: string; remarks?: string; stakeholder?: { name?: string } }[];
};

// The S/N | Product/Ledger | Quantity | Rate | [VAT] | Amount table with vendor sub-rows.
export function itemsTable<T extends Line>({
  items,
  organization,
  nameLabel,
  showVat,
  currency,
  name,
  unit = (item) => item.measurement_unit?.symbol,
  serial = (index) => String(index + 1),
}: {
  items: T[];
  organization: Organization;
  nameLabel: string;
  showVat: boolean;
  currency?: string;
  name: (item: T) => string;
  unit?: (item: T) => string | undefined;
  serial?: (index: number) => string;
}) {
  const { main, light, contrast } = documentColors(organization);
  const th = (label: string, flex: number, right = false) =>
    `<th style="background:${main};color:${contrast};width:${flex * 100}%;${right ? 'text-align:right' : ''}">${label}</th>`;
  const rows = items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const quantity = Number(item.quantity || 0);
      const rate = Number(item.rate || 0);
      const vatFactor = Number(item.vat_percentage || 0) * 0.01;
      const vendors =
        Array.isArray(item.vendors) && item.vendors.length
          ? `<tr><td></td><th colspan="${showVat ? 5 : 4}" style="background:${main};color:${contrast};text-align:center">Vendors</th></tr>` +
            item.vendors
              .map((vendor, i) => {
                const vbg = i % 2 === 0 ? '#FFFFFF' : light;
                return `<tr><td></td><td colspan="2" style="background:${vbg};padding-left:10px">${esc(vendor.name ?? vendor.stakeholder?.name)}</td><td colspan="${showVat ? 3 : 2}" style="background:${vbg};padding-left:10px">${esc(vendor.remarks)}</td></tr>`;
              })
              .join('') +
            `<tr><td colspan="6" style="height:10px"></td></tr>`
          : '';
      return `<tr>
        <td style="background:${bg}">${esc(serial(index))}</td>
        <td style="background:${bg}">${name(item)}${item.relatableNo ? `<div>${esc(item.relatableNo)}</div>` : ''}${item.remarks ? `<div>(${esc(item.remarks)})</div>` : ''}</td>
        <td class="num" style="background:${bg}">${esc(quantity.toLocaleString())} ${esc(unit(item) ?? '')}</td>
        <td class="num" style="background:${bg}">${esc(rate.toLocaleString())}</td>
        ${showVat ? `<td class="num" style="background:${bg}">${esc((rate * vatFactor || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }))}</td>` : ''}
        <td class="num" style="background:${bg}">${esc(money(quantity * rate * (1 + vatFactor), currency))}</td>
      </tr>${vendors}`;
    })
    .join('');
  return `<div class="items"><table>
    <tr>${th('S/N', 0.05)}${th(nameLabel, 0.35)}${th('Quantity', 0.2, true)}${th('Rate', 0.2, true)}${showVat ? th('VAT', 0.2, true) : ''}${th('Amount', 0.2, true)}</tr>
    ${rows}
  </table></div>`;
}

export const totalRow = (label: string, value: string, color: string) =>
  `<tr><td style="width:60%"></td><td style="color:${color};font-weight:bold">${esc(label)}</td><td class="num">${esc(value)}</td></tr>`;
