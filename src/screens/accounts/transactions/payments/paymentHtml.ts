import type { Payment } from '../../../../api/modules/accounts/transactions/payments/services';
import type { Organization } from '../../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
  money,
} from '../../../../components/documents/documentHtml';
import { readableDate } from '../../../dashboard/format';

// Port of live-repo accounts/transactions/payments/PaymentPDF.tsx (also used on screen).
export function paymentHtml(payment: Payment, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const currencyCode = payment.currency?.code;
  const showExchangeRate = !!payment.exchange_rate && payment.exchange_rate !== 1;
  const th = (label: string, flex: number, right = false) =>
    `<th style="background:${main};color:${contrast};width:${flex * 17}%;${right ? 'text-align:right' : ''}">${esc(label)}</th>`;

  const rows = payment.items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const relatable = item.relatableNo
        ? `<br/>${item.relatable_type === 'bill' ? 'Bill' : 'P.O'}: ${esc(item.relatableNo)}`
        : '';
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${esc(item.debitLedgerName || '')}</td>
        <td style="background:${bg}">${esc(item.description || '')}${relatable}</td>
        <td class="num" style="background:${bg}">${esc(Number(item.amount ?? 0).toLocaleString('en-US'))}</td>
      </tr>`;
    })
    .join('');
  const total = payment.items.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const cancelled = payment.cancelled_at
    ? `<div style="background:#B00020;padding:8px;margin-bottom:10px;border-radius:4px;color:#fff">
        <div style="font-weight:bold;font-size:11px">CANCELLED on ${esc(readableDate(payment.cancelled_at, true))}</div>
        ${payment.cancel_reason ? `<div style="font-size:9px;margin-top:2px">Reason: ${esc(payment.cancel_reason)}</div>` : ''}
      </div>`
    : '';

  const body = `
  ${cancelled}
  <div class="row">
    ${info('Transaction Date', readableDate(payment.transactionDate), main)}
    ${info('From (Credit)', payment.creditLedgerName || '', main)}
    ${info('Transaction Currency', `${payment.currency?.name ?? ''} (${currencyCode ?? ''})`, main)}
    ${payment.cost_centers?.length ? info('Cost center', payment.cost_centers.map((c) => c?.name).join(', '), main) : ''}
    ${payment.requisitionNo ? info('Reference', payment.requisitionNo, main) : ''}
    ${
      showExchangeRate
        ? info(
            'Exchange Rate',
            Number(payment.exchange_rate).toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }),
            main
          )
        : ''
    }
  </div>
  <div class="items" style="margin-top:10px"><table>
    <tr>${th('S/N', 0.3)}${th('Account Paid (Debit)', 2)}${th('Description', 2)}${th(`Amount (${currencyCode ?? ''})`, 1.5)}</tr>
    ${rows}
  </table></div>
  <table style="margin-top:10px"><tr><td style="width:52%"></td>
    <th style="background:${main};color:${contrast};text-align:right">Total</th>
    <th style="background:${main};color:${contrast};text-align:right">${esc(money(total, currencyCode))}</th>
  </tr></table>
  <div class="row" style="margin-top:20px">
    ${info('Narration', payment.narration || '', main)}
    ${payment.creator?.name ? info('Posted By', payment.creator.name, main) : ''}
  </div>`;

  return documentShell({
    organization,
    title: 'PAYMENT VOUCHER',
    number: payment.voucherNo,
    subtitle: payment.reference ? `Ref: ${payment.reference}` : undefined,
    body,
    withPrintFooter: false,
  });
}
