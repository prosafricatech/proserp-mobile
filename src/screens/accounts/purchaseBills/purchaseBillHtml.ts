import type { PurchaseBill } from '../../../api/modules/procurement/purchaseBills/services';
import type { Organization } from '../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
} from '../../../components/documents/documentHtml';
import { getLetterhead } from '../../../components/documents/letterhead';
import { readableDate } from '../../dashboard/format';

const money = (value = 0) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const purchaseBillSourceNo = (bill: PurchaseBill) =>
  bill.source?.orderNo || bill.source?.grnNo || bill.source?.certificateNo || '';

// Port of live-repo accounts/purchaseBills/PurchaseBillPDF.jsx.
export function purchaseBillHtml(bill: PurchaseBill, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const sourceNo = purchaseBillSourceNo(bill);
  const items = bill.items ?? [];
  const adjustments = bill.adjustments ?? [];
  const payments = bill.payments ?? [];
  const withQuantity = items.some((item) => item.quantity != null);

  const th = (label: string, width: number, right = false) =>
    `<th style="background:${main};color:${contrast};width:${width}%;${right ? 'text-align:right' : ''}">${esc(label)}</th>`;
  const td = (value: string, index: number, right = false) =>
    `<td class="${right ? 'num' : ''}" style="background:${index % 2 === 0 ? '#FFFFFF' : light}">${esc(value)}</td>`;

  const itemsTable = items.length
    ? `<div style="margin-top:10px;min-height:40px"><table>
        <tr>${th('Item', 45)}${withQuantity ? `${th('Qty', 18, true)}${th('Rate', 18, true)}` : ''}${th('Amount', 19, true)}</tr>
        ${items
          .map(
            (item, index) => `<tr>
              ${td(item.product?.name || item.product?.item_name || '', index)}
              ${
                withQuantity
                  ? `${td(item.quantity != null ? String(item.quantity) : '', index, true)}${td(
                      item.rate != null ? money(item.rate) : '',
                      index,
                      true
                    )}`
                  : ''
              }
              ${td(money(item.amount), index, true)}
            </tr>`
          )
          .join('')}
      </table></div>`
    : '';

  const adjustmentsTable = adjustments.length
    ? `<div style="margin-top:10px;min-height:40px"><table>
        <tr>${th('Ledger', 28)}${th('Description', 36)}${th('Type', 18)}${th('Amount', 18, true)}</tr>
        ${adjustments
          .map(
            (adjustment, index) => `<tr>
              ${td(adjustment.complement_ledger?.name ?? '', index)}
              ${td(adjustment.description ?? '', index)}
              ${td(adjustment.type, index)}
              ${td(`${adjustment.type === 'deduction' ? '-' : '+'}${money(adjustment.amount)}`, index, true)}
            </tr>`
          )
          .join('')}
      </table></div>`
    : '';

  const totals = `<div class="row">
    <div style="flex:1"></div>
    <div style="flex:1;margin-top:20px"><table>
      <tr><td style="width:60%">Goods/Services Amount</td><td class="num">${esc(money(bill.amount))}</td></tr>
      ${bill.vat_amount ? `<tr><td>VAT</td><td class="num">${esc(money(bill.vat_amount))}</td></tr>` : ''}
      <tr>
        <th style="background:${main};color:${contrast}">Net Payable to Supplier</th>
        <th style="background:${main};color:${contrast};text-align:right">${esc(money(bill.net_amount))}</th>
      </tr>
    </table></div>
  </div>`;

  const paymentsTable = payments.length
    ? `<div style="margin-top:10px;min-height:40px"><table>
        <tr>${th('Voucher No.', 34)}${th('Date', 22)}${th('Reference', 22)}${th('Amount', 22, true)}</tr>
        ${payments
          .map(
            (payment, index) => `<tr>
              ${td(`${payment.voucherNo ?? ''}${payment.cancelled_at ? ' (Cancelled)' : ''}`, index)}
              ${td(readableDate(payment.transaction_date), index)}
              ${td(payment.reference || payment.narration || '', index)}
              ${td(money(payment.amount), index, true)}
            </tr>`
          )
          .join('')}
      </table></div>`
    : '';

  const body = `
  <div class="row" style="margin-top:10px">
    ${info('Bill Date:', readableDate(bill.transaction_date), main)}
    ${info('Supplier:', bill.stakeholder?.name ?? '', main)}
    ${sourceNo ? info('Source Document:', sourceNo, main) : ''}
  </div>
  <div class="row" style="margin-top:5px;margin-bottom:10px">
    ${bill.due_date ? info('Due Date:', readableDate(bill.due_date), main) : ''}
    ${bill.internal_reference ? info('Internal Reference:', bill.internal_reference, main) : ''}
    ${bill.supplier_reference ? info('Supplier Reference:', bill.supplier_reference, main) : ''}
  </div>
  ${itemsTable}
  ${adjustmentsTable}
  ${totals}
  ${paymentsTable}
  <div class="row" style="margin-top:50px">
    <div style="flex:0.8">
      ${
        bill.narration
          ? `<div class="min" style="color:${main};font-weight:bold">Narration:</div>
             <div class="min">${esc(bill.narration)}</div>`
          : ''
      }
    </div>
    <div style="flex:0.2">
      <div class="min" style="color:${main};font-weight:bold">Prepared By:</div>
      <div class="min">${esc(bill.creator?.name ?? '')}</div>
    </div>
  </div>
  ${
    // Web PageFooter: nothing when the letterhead has a footer image.
    getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'
  }`;

  return documentShell({
    organization,
    title: 'PURCHASE BILL',
    number: bill.invoiceNo,
    body,
    withPrintFooter: false,
  });
}
