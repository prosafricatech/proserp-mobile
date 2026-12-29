import type {
  InventoryConsumption,
  InventoryTransfer,
} from '../../../api/modules/procurement/storeIssues/services';
import type { Organization } from '../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
} from '../../../components/documents/documentHtml';
import { getLetterhead } from '../../../components/documents/letterhead';
import { readableDate } from '../../dashboard/format';

// Web PageFooter: nothing when the letterhead has a footer image.
const poweredBy = (organization: Organization) =>
  getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>';

const header = (label: string, width: number, main: string, contrast: string, right = false) =>
  `<th style="background:${main};color:${contrast};width:${width}%;${right ? 'text-align:right' : ''}">${esc(label)}</th>`;

// Port of live-repo procurement/inventoryConsumptions/InventoryConsumptionPDF.jsx.
export function inventoryConsumptionHtml(
  consumption: InventoryConsumption,
  organization: Organization
) {
  const { main, light, contrast } = documentColors(organization);
  // Each item is expensed to the debit ledger of the journal at the same position.
  const rows = consumption.items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const ledger = consumption.journals[index]?.debit_ledger;
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${esc(item.product?.name ?? '')}${
          item.description ? `<br/>(${esc(item.description)})` : ''
        }</td>
        <td style="background:${bg}">${esc(ledger?.name ?? '')}</td>
        <td class="num" style="background:${bg}">${item.quantity} ${esc(item.measurement_unit?.symbol ?? '')}</td>
      </tr>`;
    })
    .join('');

  const body = `
  <div class="row">
    ${info('Consumption Date', readableDate(consumption.consumption_date), main)}
    ${info('Store', consumption.store?.name ?? '', main)}
    ${info('Cost Center', consumption.cost_center?.name ?? '', main)}
  </div>
  <div class="items" style="margin-top:10px"><table>
    <tr>
      ${header('S/N', 5, main, contrast)}${header('Product', 45, main, contrast)}
      ${header('Expense Ledger', 40, main, contrast)}${header('Quantity', 10, main, contrast)}
    </tr>
    ${rows}
  </table></div>
  <div class="row" style="margin-top:20px">
    ${info('Narration', consumption.narration ?? '', main)}
    ${info('Posted By', consumption.creator?.name ?? '', main)}
  </div>`;

  return documentShell({
    organization,
    title: 'INVENTORY CONSUMPTION',
    number: consumption.consumptionNo,
    body,
    withPrintFooter: false,
  });
}

// Port of live-repo procurement/stores/[store_id]/inventoryTransfer/InventoryTransferPDF.jsx.
export function inventoryTransferHtml(transfer: InventoryTransfer, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const isCostCenterChange = transfer.type === 'Cost Center Change';
  const rows = transfer.items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${esc(item.product?.name ?? '')}</td>
        <td style="background:${bg}">${esc(item.measurement_unit?.symbol ?? '')}</td>
        <td class="num" style="background:${bg}">${item.quantity}</td>
      </tr>`;
    })
    .join('');

  // WEB-QUIRK: the PDF prints `${value}`, so a missing narration or creator shows "undefined".
  const body = `
  <div class="row" style="margin-bottom:10px">
    ${info('Transfer Date', readableDate(transfer.transfer_date), main)}
    ${!isCostCenterChange ? info('Cost Center', transfer.source_cost_center?.name ?? '', main) : ''}
    ${info(
      'From',
      isCostCenterChange
        ? `${transfer.source_cost_center?.name}`
        : `${transfer.source_store?.name}`,
      main
    )}
    ${info(
      'To',
      isCostCenterChange
        ? `${transfer.destination_cost_center?.name}`
        : `${transfer.destination_store?.name}`,
      main
    )}
  </div>
  <div class="items"><table>
    <tr>
      ${header('S/N', 5, main, contrast)}${header('Product', 60, main, contrast)}
      ${header('Unit', 15, main, contrast)}${header('Quantity', 20, main, contrast, true)}
    </tr>
    ${rows}
  </table></div>
  <div class="row" style="margin-bottom:10px">
    ${
      transfer.vehicle_information !== null
        ? info('Vehicle Information', `${transfer.vehicle_information}`, main)
        : ''
    }
    ${
      transfer.driver_information !== null
        ? info('Driver Information', `${transfer.driver_information}`, main)
        : ''
    }
  </div>
  <div class="row" style="margin-bottom:10px">
    ${info('Narration', `${transfer.narration}`, main)}
    ${info('Transfered By', `${transfer.creator?.name}`, main)}
  </div>
  ${poweredBy(organization)}`;

  return documentShell({
    organization,
    title: 'INVENTORY TRANSFER',
    number: transfer.transferNo,
    body,
    withPrintFooter: false,
  });
}
