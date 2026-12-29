import type { RFQ, RFQStakeholder } from '../../../api/modules/procurement/rfqs/types';
import type { Organization } from '../../../auth/types';
import { documentColors, documentShell, esc } from '../../../components/documents/documentHtml';
import { getLetterhead } from '../../../components/documents/letterhead';
import { readableDate } from '../../dashboard/format';

// Web PageFooter: nothing when the letterhead has a footer image.
const poweredBy = (organization: Organization) =>
  getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>';

// Web DocumentStakeholders (fromLabel / toLabel): the organization and the addressee.
function stakeholdersBlock(organization: Organization, supplier: RFQStakeholder) {
  const { main, contrast } = documentColors(organization);
  // Web DocumentStakeholders: the letterhead can hide the organization's contacts and tax
  // numbers; with both hidden its column is left empty.
  const { hideContacts, hideTaxNumbers } = getLetterhead(organization);
  const showOrganization = !(hideContacts && hideTaxNumbers);
  const header = (label: string) =>
    `<div class="mid" style="background:${main};color:${contrast};font-weight:bold;text-align:left">${esc(label)}</div>`;
  const line = (value?: string | null) => (value ? `<div class="min">${esc(value)}</div>` : '');
  return `<div class="row" style="margin-bottom:10px">
    <div style="flex:2;padding:2px">
      ${
        showOrganization
          ? `${header('FROM')}
      ${hideContacts ? '' : `<div class="min">${esc(organization.name)}</div>`}
      ${line(!hideTaxNumbers && organization.tin ? `TIN: ${organization.tin}` : '')}
      ${line(!hideTaxNumbers && organization.settings?.vrn ? `VRN: ${organization.settings.vrn}` : '')}
      ${line(!hideContacts && organization.phone ? `Phone: ${organization.phone}` : '')}
      ${line(hideContacts ? '' : organization.email)}
      ${line(hideContacts ? '' : organization.address)}`
          : ''
      }
    </div>
    <div style="flex:1"></div>
    <div style="flex:2;padding:1px;text-align:right">
      ${header('SUPPLIER')}
      <div class="min">${esc(supplier.name)}</div>
      ${line(supplier.tin ? `TIN: ${supplier.tin}` : '')}
      ${line(supplier.vrn ? `VRN: ${supplier.vrn}` : '')}
      ${line(supplier.phone ? `Phone: ${supplier.phone}` : '')}
      ${line(supplier.email)}
      ${line(supplier.address)}
    </div>
  </div>`;
}

// Port of live-repo procurement/rfqs/RFQPDF.tsx: one copy per invited supplier. Like web,
// the document is in English and has no "Printed By / On" block.
export function rfqHtml(rfq: RFQ, supplier: RFQStakeholder, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const label = (text: string) =>
    `<div class="min" style="color:${main};font-weight:bold">${esc(text)}</div>`;
  const deadline = rfq.response_deadline ? readableDate(rfq.response_deadline) : '';

  const facts = `<div class="row" style="margin-bottom:10px">
    <div style="flex:1;padding:2px">${label('RFQ Date')}<div class="min">${esc(readableDate(rfq.rfq_date))}</div></div>
    ${
      rfq.response_deadline
        ? `<div style="flex:1;padding:2px">${label('Respond By')}<div class="min">${esc(deadline)}</div></div>`
        : ''
    }
    ${
      rfq.reference
        ? `<div style="flex:1;padding:2px">${label('Reference')}<div class="min">${esc(rfq.reference)}</div></div>`
        : ''
    }
  </div>`;

  const intro = `<div class="row" style="margin-bottom:10px"><div style="flex:1;padding:2px"><div class="min">${esc(
    `Please submit your quotation for the items listed below${
      rfq.response_deadline ? ` on or before ${deadline}` : ''
    }.`
  )}</div></div></div>`;

  const th = (text: string, width: number) =>
    `<th style="background:${main};color:${contrast};width:${width}%">${esc(text)}</th>`;
  const rows = (rfq.items ?? [])
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${esc(item.product?.name || item.product?.item_name || 'Item')}</td>
        <td style="background:${bg}">${esc(item.measurement_unit?.symbol ?? '')}</td>
        <td class="num" style="background:${bg}">${esc(item.quantity ?? '')}</td>
        <td style="background:${bg}">${esc(item.remarks || '')}</td>
      </tr>`;
    })
    .join('');
  const table = `<table>
    <tr>${th('S/N', 3.6)}${th('Product/Service', 47.6)}${th('Unit', 9.5)}${th('Quantity', 9.5)}${th('Remarks', 29.8)}</tr>
    ${rows}
  </table>`;

  const remarks = rfq.remarks
    ? `<div style="margin-top:10px">${label('Remarks')}<div class="min">${esc(rfq.remarks)}</div></div>`
    : '';

  const issuedBy = `<div class="row" style="margin-top:50px">
    <div style="flex:0.8"></div>
    <div style="flex:0.2">${label('Issued By:')}<div class="min">${esc(rfq.creator?.name ?? '')}</div></div>
  </div>
  ${poweredBy(organization)}`;

  return documentShell({
    organization,
    title: 'REQUEST FOR QUOTATION',
    number: rfq.rfqNo ?? '',
    body: `${stakeholdersBlock(organization, supplier)}${facts}${intro}${table}${remarks}${issuedBy}`,
    withPrintFooter: false,
  });
}
