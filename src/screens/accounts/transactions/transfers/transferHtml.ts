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
import type { Transfer } from './transferQueries';

// Port of live-repo accounts/transactions/tranfers/TransferPDF.tsx (the transfer voucher's PDF).
// Labels stay in English like web's PDF.
export function transferHtml(transfer: Transfer, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const currencyCode = transfer.currency?.code;
  const showExchangeRate = !!transfer.exchange_rate && transfer.exchange_rate !== 1;
  const costCenters = transfer.cost_centers ?? [];

  // Web column flex values: S/N 0.3 | Receiving Account (Debit) 2 | Description 2 | Amount 1.5.
  const th = (label: string, flex: number) =>
    `<th style="background:${main};color:${contrast};width:${((flex / 5.8) * 100).toFixed(2)}%">${esc(label)}</th>`;

  const rows = transfer.items
    .map((item, index) => {
      const background = index % 2 === 0 ? '#FFFFFF' : light;
      return `<tr>
        <td style="background:${background}">${index + 1}</td>
        <td style="background:${background}">${esc(item.debitLedgerName)}</td>
        <td style="background:${background}">${esc(item.description)}</td>
        <td class="num" style="background:${background}">${esc(
          Number(item.amount ?? 0).toLocaleString('en-US')
        )}</td>
      </tr>`;
    })
    .join('');
  const total = transfer.items.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const cancelled = transfer.cancelled_at
    ? `<div style="background:#B00020;padding:8px;margin-bottom:10px;border-radius:4px;color:#FFFFFF">
        <div style="font-weight:bold;font-size:11px">CANCELLED on ${esc(readableDate(transfer.cancelled_at, true))}</div>
        ${transfer.cancel_reason ? `<div style="font-size:9px;margin-top:2px">Reason: ${esc(transfer.cancel_reason)}</div>` : ''}
      </div>`
    : '';

  const body = `
  ${cancelled}
  <div class="row">
    ${info('Transfer Date', readableDate(transfer.transactionDate), main)}
    ${info('From (Credit)', transfer.creditLedgerName, main)}
    ${info('Transaction Currency', `${transfer.currency?.name ?? ''} (${currencyCode ?? ''})`, main)}
    ${
      costCenters.length > 0
        ? info('Cost center', costCenters.map((costCenter) => costCenter.name).join(', '), main)
        : ''
    }
    ${
      showExchangeRate
        ? info(
            'Exchange Rate',
            Number(transfer.exchange_rate).toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }),
            main
          )
        : ''
    }
  </div>
  <div class="items" style="margin-top:10px"><table>
    <tr>${th('S/N', 0.3)}${th('Receiving Account (Debit)', 2)}${th('Description', 2)}${th(`Amount (${currencyCode ?? ''})`, 1.5)}</tr>
    ${rows}
  </table></div>
  <table style="margin-top:10px"><tr>
    <td style="width:51.7%"></td>
    <th style="width:23%;background:${main};color:${contrast};text-align:right">Total</th>
    <th style="width:25.3%;background:${main};color:${contrast};text-align:right">${esc(money(total, currencyCode))}</th>
  </tr></table>
  <div class="row" style="margin-top:20px">
    ${info('Narration', transfer.narration ?? '', main)}
    ${info('Posted By', transfer.creator?.name ?? '', main)}
  </div>
  ${
    // Web PageFooter: nothing when the letterhead has a footer image.
    getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'
  }`;

  return documentShell({
    organization,
    title: 'FUND TRANSFER',
    number: transfer.voucherNo,
    subtitle: transfer.reference ? `Ref: ${transfer.reference}` : undefined,
    body,
    withPrintFooter: false,
  });
}
