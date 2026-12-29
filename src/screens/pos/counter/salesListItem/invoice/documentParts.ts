import type { Organization } from '../../../../../auth/types';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
  type PageOrientation,
} from '../../../../../components/documents/letterhead';
import { escapeHtml } from '../../../../../lib/files/share';

// HTML building blocks shared by InvoicePDF and AdjustmentPDF. Web draws them with
// @react-pdf/renderer (PdfPage, pdf-styles.ts, PdfLogo, DocumentStakeholders, PageFooter); mobile writes
// the same A4 layout as HTML for expo-print and the WebView viewer. Labels stay in English like
// web's PDFs.

export const esc = escapeHtml;

export const pdfColors = (organization: Organization) => ({
  main: organization.settings?.main_color || '#2113AD',
  light: organization.settings?.light_color || '#bec5da',
  contrast: organization.settings?.contrast_text || '#FFFFFF',
});

// web toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const twoDecimals = (value: number) =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// pdf-styles.ts as CSS (sizes in px stand for react-pdf points).
const styles = `
  @page { size: A4; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .micro { font-size: 5px; padding: 0.5px; }
  .info { flex: 1; padding: 2px; }
  .logo { max-width: 100%; max-height: 80px; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; }
  th { font-size: 10px; font-weight: bold; padding: 4px; text-align: left; }
  td { font-size: 8px; padding: 2px; vertical-align: top; }
  .num { text-align: right; }
  .total th { text-align: right; }
  .footer { text-align: center; font-size: 9px; margin-top: 24px; }
`;

// Web PdfPage (A4) with PageFooter. Given the organization, the page carries its letterhead
// and the "Powered by" line gives way to a footer image.
export function pdfPage(
  title: string,
  body: string,
  organization?: Organization,
  orientation: PageOrientation = 'portrait'
) {
  const letterhead = getLetterhead(organization, 'A4', orientation);
  const content = `
${body}
${letterhead.footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'}`;
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>${styles}${letterheadCss(letterhead, '30px')}</style></head>
<body>${letterheadBody(letterhead, content)}</body></html>`;
}

// PdfLogo: the logo, or the organization name when there is none; nothing when the
// letterhead has a header image.
export const pdfLogo = (organization: Organization) =>
  getLetterhead(organization).header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

// A label in the main colour over its value (the minInfo pairs of the PDFs).
export const pdfInfo = (label: string, value: string, color: string, extraStyle = '') =>
  `<div class="info" style="${extraStyle}"><div class="min" style="color:${color}">${esc(label)}</div><div class="min">${esc(value)}</div></div>`;

type Party = {
  name?: string | null;
  tin?: string | null;
  vrn?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
};

// Port of live-repo components/pdf/DocumentStakeholders.tsx ("BILL FROM" / "BILL TO").
export function pdfStakeholders(organization: Organization, stakeholder: Party) {
  const { main, contrast } = pdfColors(organization);
  // Web: the letterhead can hide the organization's contacts and tax numbers; with both
  // hidden the "BILL FROM" column is left empty.
  const { hideContacts, hideTaxNumbers } = getLetterhead(organization);
  const showOrganization = !(hideContacts && hideTaxNumbers);
  const lines = (values: (string | false | null | undefined)[]) =>
    values
      .filter(Boolean)
      .map((value) => `<div class="min">${esc(String(value))}</div>`)
      .join('');
  const header = (label: string) =>
    `<div class="mid" style="background:${main};color:${contrast};font-weight:bold;padding:4px;text-align:left">${label}</div>`;

  return `<div class="row" style="margin-bottom:10px">
    <div style="flex:2;padding:2px">
      ${
        showOrganization
          ? `${header('BILL FROM')}
      ${lines([
        !hideContacts && organization.name,
        !hideTaxNumbers && organization.tin && `TIN: ${organization.tin}`,
        !hideTaxNumbers && organization.settings?.vrn && `VRN: ${organization.settings.vrn}`,
        !hideContacts && organization.phone && `Phone: ${organization.phone}`,
        !hideContacts && organization.email,
        !hideContacts && organization.address,
      ])}`
          : ''
      }
    </div>
    <div style="flex:1"></div>
    <div style="flex:2;padding:1px;text-align:right">
      ${header('BILL TO')}
      ${lines([
        stakeholder.name,
        stakeholder.tin && `TIN: ${stakeholder.tin}`,
        stakeholder.vrn && `VRN: ${stakeholder.vrn}`,
        stakeholder.phone && `Phone: ${stakeholder.phone}`,
        stakeholder.email,
        stakeholder.address,
      ])}
    </div>
  </div>`;
}

// The right-aligned Total / VAT / Grand Total bars under an items table.
export function pdfTotalRow({
  label,
  value,
  spacer,
  color,
  contrast,
  style = '',
}: {
  label: string;
  value: string;
  spacer: number;
  color: string;
  contrast: string;
  style?: string;
}) {
  const total = spacer + 2.2 + 2;
  const width = (flex: number) => `${(flex / total) * 100}%`;
  return `<table class="total" style="${style}"><tr>
    <td style="width:${width(spacer)}"></td>
    <th style="width:${width(2.2)};background:${color};color:${contrast}">${esc(label)}</th>
    <th style="width:${width(2)};background:${color};color:${contrast}">${esc(value)}</th>
  </tr></table>`;
}
