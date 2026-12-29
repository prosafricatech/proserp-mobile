import type { StockAdjustmentDetails } from '../../../../api/modules/procurement/stockAdjustments/services';
import type { Organization } from '../../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
} from '../../../../components/documents/documentHtml';
import { readableDate } from '../../../dashboard/format';

// Port of live-repo stockAdjustments/StockAdjustmentPDF.jsx. Labels stay in English like the
// web PDF, which has no page footer.

const header = (label: string, width: number, main: string, contrast: string) =>
  `<th style="background:${main};color:${contrast};width:${width}%">${label}</th>`;

// Web prints `${value}` and `value.toLocaleString()`.
const text = (value: unknown) => esc(value === null || value === undefined ? '' : String(value));
const grouped = (value: number) => value.toLocaleString('en-US');

export function stockAdjustmentHtml(
  adjustment: StockAdjustmentDetails,
  organization: Organization
) {
  const { main, light, contrast } = documentColors(organization);
  const movements = adjustment.inventory_movements ?? [];
  const totalValueChange = movements.reduce(
    (sum, movement) => sum + Number(movement.rate) * Number(movement.stock_change),
    0
  );

  const rows = movements
    .map((movement, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const valueChange = Number(movement.rate) * Number(movement.stock_change);
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${text(movement.product?.name)}</td>
        <td style="background:${bg}">${text(movement.product?.measurement_unit?.symbol)}</td>
        <td class="num" style="background:${bg}">${text(movement.balance_before)}</td>
        <td class="num" style="background:${bg}">${text(movement.actual_stock)}</td>
        <td class="num" style="background:${bg}">${text(movement.stock_change)}</td>
        <td class="num" style="background:${bg}">${esc(grouped(Number(movement.rate)))}</td>
        <td class="num" style="background:${bg}">${esc(grouped(valueChange))}</td>
      </tr>`;
    })
    .join('');

  const body = `
  <div class="row">
    ${info('Adjustment Date', readableDate(adjustment.adjustment_date), main)}
    ${info('Store', adjustment.store?.name ?? '', main)}
    ${info('Cost Center', adjustment.cost_center?.name ?? '', main)}
  </div>
  <div class="items" style="margin-top:10px"><table>
    <tr>
      ${header('S/N', 4.2, main, contrast)}${header('Product', 33.3, main, contrast)}
      ${header('Unit', 4.2, main, contrast)}${header('Qty<br/>Before', 8.3, main, contrast)}
      ${header('Qty<br/>After', 8.3, main, contrast)}${header('Stock Change', 8.3, main, contrast)}
      ${header('Unit Cost', 16.7, main, contrast)}${header('Value Change', 16.7, main, contrast)}
    </tr>
    ${rows}
    <tr>
      <th colspan="7" style="background:${main};color:${contrast};text-align:right">Total</th>
      <th style="background:${main};color:${contrast};text-align:right">${esc(grouped(totalValueChange))}</th>
    </tr>
  </table></div>
  <div class="row" style="margin-top:20px">
    ${info('Adjustment Reason', adjustment.reason ?? '', main)}
    ${info('Narration', adjustment.narration ?? '', main)}
    ${info('Posted By', adjustment.creator?.name ?? '', main)}
  </div>`;

  return documentShell({
    organization,
    title: 'STOCK ADJUSTMENT',
    number: adjustment.adjustmentNo,
    body,
    withPrintFooter: false,
  });
}
