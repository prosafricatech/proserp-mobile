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
import type { JournalDetails } from './journalQueries';

// Web column flex values: S/N, Description, Credit Account, Debit Account, Amount.
const COLUMNS = [0.3, 2, 2, 2, 1.5];
const COLUMN_TOTAL = COLUMNS.reduce((sum, flex) => sum + flex, 0);
const width = (flex: number, total = COLUMN_TOTAL) => `${((flex / total) * 100).toFixed(1)}%`;

// Port of live-repo accounts/transactions/journals/JournalPDF.tsx. The labels stay in English,
// like web's PDF.
export function journalHtml(journal: JournalDetails, organization: Organization) {
  const { main, light, contrast } = documentColors(organization);
  const currencyCode = journal.currency?.code;
  const showExchangeRate = !!journal.exchange_rate && journal.exchange_rate !== 1;
  const items = journal.items ?? [];

  const th = (label: string, flex: number) =>
    `<th style="background:${main};color:${contrast};width:${width(flex)}">${esc(label)}</th>`;

  const rows = items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const relatable = item.relatableNo ? ` (${esc(item.relatableNo)})` : '';
      // Web amount?.toLocaleString(): nothing when the amount is missing.
      const amount = item.amount == null ? '' : Number(item.amount).toLocaleString('en-US');
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${esc(item.description ?? '')}${relatable}</td>
        <td style="background:${bg}">${esc(item.creditLedgerName ?? '')}</td>
        <td style="background:${bg}">${esc(item.debitLedgerName ?? '')}</td>
        <td class="num" style="background:${bg}">${esc(amount)}</td>
      </tr>`;
    })
    .join('');
  const total = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const cancelled = journal.cancelled_at
    ? `<div style="background:#B00020;padding:8px;margin-bottom:10px;border-radius:4px;color:#fff">
        <div style="font-weight:bold;font-size:11px">CANCELLED on ${esc(readableDate(journal.cancelled_at, true))}</div>
        ${journal.cancel_reason ? `<div style="font-size:9px;margin-top:2px">Reason: ${esc(journal.cancel_reason)}</div>` : ''}
      </div>`
    : '';

  const exchangeRate = showExchangeRate
    ? info(
        'Exchange Rate',
        Number(journal.exchange_rate).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }),
        main
      )
    : '';

  const body = `
  ${cancelled}
  <div class="row">
    ${info('Journal Date', readableDate(journal.transaction_date), main)}
    ${
      journal.cost_centers?.length
        ? info(
            'Cost center',
            journal.cost_centers.map((costCenter) => costCenter.name).join(', '),
            main
          )
        : ''
    }
    ${info('Transaction Currency', `${journal.currency?.name ?? ''} (${currencyCode ?? ''})`, main)}
    ${exchangeRate}
  </div>
  <div class="items" style="margin-top:10px"><table>
    <tr>${th('S/N', 0.3)}${th('Description', 2)}${th('Credit Account', 2)}${th('Debit Account', 2)}${th(`Amount (${currencyCode ?? ''})`, 1.5)}</tr>
    ${rows}
  </table></div>
  <table style="margin-top:10px"><tr>
    <td style="width:${width(4.5, 8.7)}"></td>
    <th style="background:${main};color:${contrast};text-align:right;width:${width(2, 8.7)}">Total</th>
    <th style="background:${main};color:${contrast};text-align:right">${esc(money(total, currencyCode))}</th>
  </tr></table>
  <div class="row" style="margin-top:20px">
    ${info('Narration', journal.narration || '', main)}
    ${info('Posted By', journal.creator?.name ?? '', main)}
  </div>
  ${
    // Web PageFooter: nothing when the letterhead has a footer image.
    getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'
  }`;

  return documentShell({
    organization,
    title: 'JOURNAL VOUCHER',
    number: journal.voucherNo,
    subtitle: journal.reference ? `Ref: ${journal.reference}` : undefined,
    body,
    // Web JournalPDF has the PageFooter but no "Printed By / On" block.
    withPrintFooter: false,
  });
}
