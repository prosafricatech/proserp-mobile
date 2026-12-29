import type { InvoiceDetails } from '../../../../../api/modules/pos/sales/invoices/services';
import type { Organization } from '../../../../../auth/types';
import { qrSvgMarkup } from '../../../../../lib/qrCode';
import { readableDate } from '../../../../dashboard/format';
import {
  esc,
  pdfColors,
  pdfInfo,
  pdfLogo,
  pdfPage,
  pdfStakeholders,
  pdfTotalRow,
  twoDecimals,
} from './documentParts';
import { currencyAmount } from './invoiceQueries';

// Web draws QRCode.toDataURL(verification_url) at 50 x 50; the shared encoder of the sale
// receipt writes the same symbol as SVG (it throws only for text too long for a QR code).
const verificationQr = (url: string) => {
  try {
    return qrSvgMarkup(url, 50);
  } catch {
    return '';
  }
};

// Port of live-repo pos/counter/salesListItem/invoice/InvoicePDF.tsx. Web only offers this
// PDF (no on-screen version); mobile shows the same HTML in the document viewer and shares it
// as a PDF.
export function invoiceHtml(invoice: InvoiceDetails, organization: Organization) {
  const { main, light, contrast } = pdfColors(organization);
  const currencyCode = invoice.currency?.code;
  const items = invoice.items ?? [];
  const vfd = invoice.vfd_receipt;

  // Total for only items require VAT inclusive.
  const totalAmountForVAT = items
    .filter((item) => item.vat_exempted !== 1)
    .reduce((total, item) => total + Number(item.vat_amount || 0), 0);

  const verification = vfd
    ? `<div class="row" style="justify-content:flex-end;align-items:center;margin-top:10px">
        <div>
          <div class="micro">${esc(vfd.verification_code)}</div>
          <div class="micro">${esc(readableDate(vfd.receipt_date))}</div>
          <div class="micro">${esc(vfd.receipt_time)}</div>
        </div>
        <div>${verificationQr(vfd.verification_url)}</div>
      </div>
      <div class="micro" style="text-align:right">${esc(vfd.verification_url)}</div>`
    : '';

  const header = `<div class="row" style="margin-bottom:10px">
    <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${pdfLogo(organization)}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${vfd ? 'TAX INVOICE' : 'INVOICE'}</div>
      <div class="mid">${esc(invoice.invoiceNo)}</div>
      ${verification}
    </div>
  </div>`;

  const details = `<div class="row" style="margin-bottom:8px">
    ${pdfInfo('Invoice Date', readableDate(invoice.transaction_date, false), main)}
    ${invoice.due_date ? pdfInfo('Due Date', readableDate(invoice.due_date, false), main) : ''}
    ${invoice.internal_reference ? pdfInfo('Internal Reference', invoice.internal_reference, main) : ''}
    ${invoice.customer_reference ? pdfInfo('Customer Reference', invoice.customer_reference, main) : ''}
  </div>`;

  const th = (label: string, flex: number) =>
    `<th style="background:${main};color:${contrast};width:${(flex / 6.8) * 100}%">${label}</th>`;
  const rows = items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const unit =
        typeof item.measurement_unit === 'object'
          ? (item.measurement_unit?.symbol ?? '')
          : (item.measurement_unit ?? '');
      const quantity = Number(item.quantity || 0);
      const rate = Number(item.rate || 0);
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">
          <div>${esc(item.product?.name ?? '')}</div>
          ${item.description ? `<div>(${esc(item.description)})</div>` : ''}
        </td>
        <td style="background:${bg}">${esc(unit)}</td>
        <td class="num" style="background:${bg}">${esc(item.quantity)}</td>
        <td class="num" style="background:${bg}">${twoDecimals(rate)}</td>
        <td class="num" style="background:${bg}">${twoDecimals(quantity * rate)}</td>
      </tr>`;
    })
    .join('');

  const total = (label: string, value: number, style = '') =>
    pdfTotalRow({
      label,
      value: currencyAmount(value, currencyCode),
      spacer: 4.3,
      color: main,
      contrast,
      style,
    });

  const totals = `
    ${total('Total', Number(invoice.amount || 0), 'margin-top:4px')}
    ${
      totalAmountForVAT > 0
        ? `${total('VAT', totalAmountForVAT, 'margin-top:1px')}
           ${total('Grand Total (VAT Incl.)', Number(invoice.amount || 0) + totalAmountForVAT, 'margin-top:1px;margin-bottom:30px')}`
        : ''
    }`;

  const notes = `<div class="row" style="margin-top:5px">
    ${invoice.narration ? pdfInfo('Narration', invoice.narration, main) : ''}
    ${
      invoice.terms_and_instructions
        ? pdfInfo('Terms And Instructions', invoice.terms_and_instructions, main)
        : ''
    }
  </div>`;

  const signatures = `<div class="row" style="margin-top:15px">
    <div class="info">
      <div class="min" style="color:${main}">Prepared By</div>
      <div class="min" style="padding-top:5px">${esc(invoice.creator?.name ?? '')}</div>
    </div>
    <div class="info">
      <div class="min" style="color:${main}">Received By</div>
      <div class="min" style="padding-top:5px;text-decoration:underline;white-space:pre">${'\u00A0'.repeat(84)}</div>
    </div>
  </div>`;

  return pdfPage(
    invoice.invoiceNo,
    `${header}
    ${pdfStakeholders(organization, invoice.stakeholder ?? {})}
    ${details}
    <div style="min-height:130px"><table>
      <tr>${th('S/N', 0.3)}${th('Product', 3)}${th('Unit', 0.5)}${th('Quantity', 1)}${th('Unit Price', 1)}${th('Amount', 1)}</tr>
      ${rows}
    </table></div>
    ${totals}
    ${notes}
    ${signatures}`,
    organization
  );
}
