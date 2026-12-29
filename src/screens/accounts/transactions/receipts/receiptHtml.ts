import type { ReceiptDetails } from '../../../../api/modules/pos/sales/receipts/services';
import type { Organization } from '../../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
  money,
} from '../../../../components/documents/documentHtml';
import { getLetterhead } from '../../../../components/documents/letterhead';
import { readableDate } from '../../../dashboard/format';

// Port of live-repo accounts/transactions/receipts/ReceiptPDF.tsx, the voucher web shows for a
// sale receipt. Labels stay in English like web's PDF.
export function receiptHtml(transaction: ReceiptDetails, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const currencyCode = transaction.currency?.code;
  const showExchangeRate = !!transaction.exchange_rate && transaction.exchange_rate !== 1;
  const costCenters = transaction.cost_centers ?? [];

  // Web column flex values: S/N 0.3 | From (Credit) 2 | Description 2 | Amount 1.5.
  const th = (label: string, flex: number) =>
    `<th style="background:${main};color:${contrast};width:${((flex / 5.8) * 100).toFixed(2)}%">${esc(label)}</th>`;

  const rows = transaction.items
    .map((item, index) => {
      const background = index % 2 === 0 ? '#FFFFFF' : light;
      return `<tr>
        <td style="background:${background}">${index + 1}</td>
        <td style="background:${background}">${esc(item.creditLedgerName)}</td>
        <td style="background:${background}">${esc(item.description)}</td>
        <td class="num" style="background:${background}">${esc(
          Number(item.amount ?? 0).toLocaleString('en-US')
        )}</td>
      </tr>`;
    })
    .join('');
  const total = transaction.items.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const cancelled = transaction.cancelled_at
    ? `<div style="background:#B00020;padding:8px;margin-bottom:10px;border-radius:4px;color:#FFFFFF">
        <div style="font-weight:bold;font-size:11px">CANCELLED on ${esc(readableDate(transaction.cancelled_at, true))}</div>
        ${transaction.cancel_reason ? `<div style="font-size:9px;margin-top:2px">Reason: ${esc(transaction.cancel_reason)}</div>` : ''}
      </div>`
    : '';

  const body = `
  ${cancelled}
  <div class="row">
    ${info('Transaction Date', readableDate(transaction.transactionDate), main)}
    ${info('Receiving Account (Debit)', transaction.debitLedgerName, main)}
    ${info('Transaction Currency', `${transaction.currency?.name ?? ''} (${currencyCode ?? ''})`, main)}
    ${
      costCenters.length > 0
        ? info('Cost center', costCenters.map((costCenter) => costCenter.name).join(', '), main)
        : ''
    }
    ${
      showExchangeRate
        ? info(
            'Exchange Rate',
            Number(transaction.exchange_rate).toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }),
            main
          )
        : ''
    }
  </div>
  <div class="items" style="margin-top:10px"><table>
    <tr>${th('S/N', 0.3)}${th('From (Credit)', 2)}${th('Description', 2)}${th(`Amount (${currencyCode ?? ''})`, 1.5)}</tr>
    ${rows}
  </table></div>
  <table style="margin-top:10px"><tr>
    <td style="width:51.7%"></td>
    <th style="width:23%;background:${main};color:${contrast};text-align:right">Total</th>
    <th style="width:25.3%;background:${main};color:${contrast};text-align:right">${esc(money(total, currencyCode))}</th>
  </tr></table>
  <div class="row" style="margin-top:20px">
    ${info('Narration', transaction.narration || '-', main)}
    ${info('Posted By', transaction.creator?.name ?? '', main)}
  </div>
  ${
    // Web PageFooter: nothing when the letterhead has a footer image.
    getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'
  }`;

  return documentShell({
    organization,
    title: 'RECEIPT VOUCHER',
    number: transaction.voucherNo,
    subtitle: transaction.reference ? `Ref: ${transaction.reference}` : undefined,
    body,
    withPrintFooter: false,
  });
}
