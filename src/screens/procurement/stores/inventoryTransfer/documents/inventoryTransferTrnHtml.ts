import type { InventoryTrnDetails } from '../../../../../api/modules/procurement/inventoryTransfers/services';
import type { Organization } from '../../../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
} from '../../../../../components/documents/documentHtml';
import { getLetterhead } from '../../../../../components/documents/letterhead';
import { readableDate } from '../../../../dashboard/format';

// Web PageFooter: nothing when the letterhead has a footer image.
const poweredBy = (organization: Organization) =>
  getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>';

// Port of live-repo inventoryTransfer/InventoryTransferTrnPDF.jsx (Transfer Receipt Note).
// Labels stay in English like the web PDF.

const header = (label: string, width: number, main: string, contrast: string, right = false) =>
  `<th style="background:${main};color:${contrast};width:${width}%;${right ? 'text-align:right' : ''}">${label}</th>`;

export function inventoryTransferTrnHtml(trn: InventoryTrnDetails, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const rows = trn.items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${esc(item.product?.name ?? '')}</td>
        <td style="background:${bg}">${esc(item.measurement_unit?.symbol ?? '')}</td>
        <td class="num" style="background:${bg}">${esc(String(item.quantity))}</td>
      </tr>`;
    })
    .join('');

  const body = `
  <div class="row" style="margin-bottom:10px">
    ${info('Transfer No', trn.transfer?.transferNo ?? '', main)}
    ${info('Date Received', readableDate(trn.date_received), main)}
    ${info('Received by', trn.creator?.name ?? '', main)}
  </div>
  <div style="min-height:80px"><table>
    <tr>
      ${header('S/N', 8.3, main, contrast)}${header('Product', 50, main, contrast)}
      ${header('Units', 16.7, main, contrast)}${header('Quantity', 25, main, contrast)}
    </tr>
    ${rows}
  </table></div>
  <div class="row" style="margin-bottom:10px">
    ${info('Remarks', trn.remarks ?? '', main)}
  </div>
  ${poweredBy(organization)}`;

  return documentShell({
    organization,
    title: 'TRN',
    number: trn.trnNo,
    body,
    withPrintFooter: false,
  });
}
