// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/materialIssued/
// SubContractMaterialIssuedPDF.jsx. Web draws it with @react-pdf/renderer (pdf-styles.ts,
// PdfLogo, PageFooter); mobile writes the same A4 layout as HTML for the document viewer
// (expo-print turns it into the PDF that is shared).
import type { MaterialIssued } from '../../../../../../../api/modules/projectManagement/types';
import type { Organization } from '../../../../../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
} from '../../../../../../../components/documents/documentHtml';
import { getLetterhead } from '../../../../../../../components/documents/letterhead';
import { dictionary } from '../../../../../../../i18n';
import { readableDate } from '../../../../../../dashboard/format';

const t = dictionary.projectManagement.subcontracts.materialIssued;

// Web leaves an underlined blank for the receiver's name and signature.
const blank = (width: number) =>
  `<div class="min" style="text-decoration:underline;white-space:pre">${' '.repeat(width)}</div>`;

export function subcontractMaterialIssuedHtml(
  materialIssued: MaterialIssued,
  organization: Organization
) {
  const { main, light, contrast } = documentColors(organization);
  const label = (text: string, extra = '') =>
    `<div class="min" style="color:${main};${extra}">${esc(text)}</div>`;
  const value = (text?: string | null) => `<div class="min">${esc(text ?? '')}</div>`;
  const th = (text: string, flex: number) =>
    `<th style="background:${main};color:${contrast};width:${(flex / 4.6) * 100}%">${esc(text)}</th>`;

  const items = materialIssued.items ?? [];
  const rows = items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${esc(item.product?.name ?? '')}</td>
        <td style="background:${bg}">${esc(item.measurement_unit?.symbol ?? '')}</td>
        <td class="num" style="background:${bg}">${esc(String(item.quantity ?? ''))}</td>
      </tr>`;
    })
    .join('');

  const body = `
  <div class="row" style="margin-bottom:10px">
    <div style="flex:0.5;padding:2px">${label(t.issueDate)}${value(
      materialIssued.issue_date ? readableDate(materialIssued.issue_date, false) : ''
    )}</div>
    <div style="flex:1;padding:2px">${label(t.project)}${value(
      materialIssued.subcontract?.project?.name
    )}</div>
    <div style="flex:0.5;padding:2px">${
      materialIssued.reference ? `${label(t.reference)}${value(materialIssued.reference)}` : ''
    }</div>
  </div>
  <div class="row" style="margin-bottom:10px">
    <div style="flex:0.5;padding:2px">${label(t.subcontractNo)}${value(
      materialIssued.subcontract?.subcontractNo
    )}</div>
    <div style="flex:1.5;padding:2px">${label(t.subcontractorName)}${value(
      materialIssued.subcontract?.subcontractor?.name
    )}</div>
  </div>
  <div style="min-height:200px"><table>
    <tr>${th('S/N', 0.3)}${th(t.material, 3)}${th(t.unit, 0.5)}${th(t.quantity, 0.8)}</tr>
    ${rows}
  </table></div>
  ${
    materialIssued.remarks
      ? `<div style="margin-top:5px">${label(t.remarks)}${value(materialIssued.remarks)}</div>`
      : ''
  }
  <div class="row" style="margin-top:20px">
    <div style="flex:0.4;padding:2px">${label(t.issuedBy, 'padding-bottom:10px')}${value(
      materialIssued.creator?.name
    )}</div>
    <div style="flex:0.4;padding:2px">${label(t.receivedBy, 'padding-bottom:10px')}${blank(84)}</div>
    <div style="flex:0.2;padding:2px">${label(
      t.signature,
      'padding-bottom:10px;padding-left:3px'
    )}${blank(48)}</div>
  </div>
  ${
    // Web PageFooter: nothing when the letterhead has a footer image.
    getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'
  }`;

  // Web has a page footer but no "Printed By / On" block.
  return documentShell({
    organization,
    title: t.subcontractMaterialUsed,
    number: materialIssued.issueNo ?? '',
    body,
    withPrintFooter: false,
  });
}
