import type { Proforma } from '../../../api/modules/pos/proformas/types';
import type { Organization } from '../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
} from '../../../components/documents/documentHtml';
import { getLetterhead } from '../../../components/documents/letterhead';
import { readableDate } from '../../dashboard/format';
import { currencyAmount } from './proformaQueries';

// Web PageFooter: nothing when the letterhead has a footer image.
const poweredBy = (organization: Organization) =>
  getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>';

// web toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

// Port of live-repo components/pdf/DocumentStakeholders.tsx ("BILL FROM" / "BILL TO").
function stakeholdersBlock(proforma: Proforma, organization: Organization) {
  const { main, contrast } = documentColors(organization);
  // Web DocumentStakeholders: the letterhead can hide the organization's contacts and tax
  // numbers; with both hidden its column is left empty.
  const { hideContacts, hideTaxNumbers } = getLetterhead(organization);
  const showOrganization = !(hideContacts && hideTaxNumbers);
  const stakeholder = proforma.stakeholder;
  if (!stakeholder) return '';

  const lines = (values: (string | false | null | undefined)[]) =>
    values
      .filter(Boolean)
      .map((value) => `<div class="min">${esc(value)}</div>`)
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

// Port of live-repo pos/proformaInvoices/ProformaInvoicePDF.tsx as HTML (expo-print / WebView).
// Labels stay in English like web's PDF.
export function proformaInvoiceHtml(proforma: Proforma, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const currencyCode = proforma.currency?.code;
  const vatPercentage = proforma.vat_percentage ?? 0;
  const withVat = vatPercentage > 0;
  const amount = proforma.amount ?? 0;
  const vatAmount = proforma.vat_amount ?? 0;

  const th = (label: string, width: string, extra = '') =>
    `<th style="background:${main};color:${contrast};width:${width};${extra}">${label}</th>`;

  const rows = (proforma.items ?? [])
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const vatExempted = !!item.product?.vat_exempted;
      const photo = item.product?.main_photo?.full_path;
      const product = `<div class="row" style="align-items:flex-start;gap:4px">
          ${
            photo
              ? `<img src="${esc(photo)}" style="width:48px;height:48px;border-radius:4px;flex-shrink:0;object-fit:cover" />`
              : ''
          }
          <div style="flex:1">
            <div>${esc(item.product?.name)}${
              item.product?.description
                ? `<span style="font-size:9px;color:#888"> (${esc(item.product.description)})</span>`
                : ''
            }</div>
            ${
              item.description
                ? `<div style="font-size:10px;color:#888;margin-top:2px">${esc(item.description)}</div>`
                : ''
            }
          </div>
        </div>`;

      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${product}</td>
        <td style="background:${bg}">${esc(item.measurement_unit?.symbol)}</td>
        <td class="num" style="background:${bg}">${esc(item.quantity)}</td>
        <td class="num" style="background:${bg}">${twoDecimals(item.rate)}</td>
        ${
          withVat
            ? `<td class="num" style="background:${bg}">${twoDecimals(
                !vatExempted ? vatPercentage * item.rate * 0.01 : 0
              )}</td>`
            : ''
        }
        <td class="num" style="background:${bg}">${twoDecimals(
          item.quantity * item.rate * (!vatExempted ? (100 + vatPercentage) * 0.01 : 1)
        )}</td>
      </tr>`;
    })
    .join('');

  // The right-aligned Total / VAT / Grand Total bars under the items table.
  const totalRow = (label: string, value: string) => `<table style="margin-top:4px"><tr>
      <td style="width:${withVat ? '50%' : '60%'}"></td>
      <th style="background:${main};color:${contrast};width:${withVat ? '26%' : '21%'}">${esc(label)}</th>
      <th style="background:${main};color:${contrast};width:${withVat ? '24%' : '19%'};text-align:right">${esc(value)}</th>
    </tr></table>`;

  const body = `
  ${stakeholdersBlock(proforma, organization)}
  <div class="row" style="margin-bottom:10px">
    ${info('Proforma Date', readableDate(proforma.proforma_date), main)}
    ${proforma.reference ? info('Reference', proforma.reference, main) : ''}
    ${proforma.expiry_date ? info('Valid Until', readableDate(proforma.expiry_date), main) : ''}
    <div style="flex:2"></div>
  </div>
  <div class="items"><table>
    <tr>
      ${th('S/N', '5%')}${th('Product/Service', '35%')}${th('Unit', '10%')}${th('Quantity', '10%')}
      ${th(`Price ${vatPercentage ? ' (Excl. )' : ''}`, withVat ? '16%' : '21%')}
      ${withVat ? th('VAT', '10%') : ''}
      ${th(`Amount ${vatPercentage ? ' (Incl. )' : ''}`, withVat ? '14%' : '19%')}
    </tr>
    ${rows}
  </table></div>
  ${totalRow('Total', currencyAmount(amount, currencyCode))}
  ${
    withVat
      ? `${totalRow('VAT', currencyAmount(vatAmount, currencyCode))}${totalRow(
          'Grand Total (VAT Incl.)',
          currencyAmount(amount + vatAmount, currencyCode)
        )}`
      : ''
  }
  ${proforma.remarks ? `<div class="row" style="margin-top:5px">${info('Remarks', proforma.remarks, main)}</div>` : ''}
  ${poweredBy(organization)}`;

  return documentShell({
    organization,
    title: 'PROFORMA INVOICE',
    number: proforma.proformaNo ?? '',
    body,
    withPrintFooter: false,
  });
}
