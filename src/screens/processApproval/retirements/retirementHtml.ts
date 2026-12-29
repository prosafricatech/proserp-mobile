import type { Retirement } from '../../../api/modules/processApproval/retirements/services';
import type { Organization } from '../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
} from '../../../components/documents/documentHtml';
import { readableDate } from '../../dashboard/format';
import { itemSource, totalRetired } from './retirementFormat';

// Port of live-repo imprestRetirement/preview/ImprestRetirementPDF.tsx.
export function retirementHtml(retirement: Retirement, organization: Organization) {
  const { main, contrast } = documentColors(organization);
  const light = organization.settings?.light_color || '#eceef8';
  const currencyCode =
    retirement.currency?.code ||
    retirement.currency_code ||
    retirement.imprest_approval?.requisition?.currency?.code ||
    'TZS';
  const money = (value: number) => {
    try {
      return value.toLocaleString('en-US', { style: 'currency', currency: currencyCode });
    } catch {
      return `${currencyCode} ${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
    }
  };
  const items = retirement.items ?? [];
  const total = totalRetired(retirement);
  const th = (label: string, width: string, right = false) =>
    `<th style="background:${main};color:${contrast};width:${width};${right ? 'text-align:right' : ''}">${esc(label)}</th>`;

  const rows = items.length
    ? items
        .map((item, index) => {
          const bg = index % 2 === 0 ? '#FFFFFF' : light;
          return `<tr>
            <td style="background:${bg}">${index + 1}</td>
            <td style="background:${bg}">${esc(itemSource(retirement, item))}</td>
            <td style="background:${bg}">${esc(item.description || '-')}</td>
            <td class="num" style="background:${bg}">${esc(Number(item.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}</td>
          </tr>`;
        })
        .join('')
    : `<tr><td colspan="4" style="text-align:center">No retirement items</td></tr>`;

  const body = `
  <div class="row" style="margin-bottom:10px">
    ${info('Status', retirement.status_label || retirement.status || '-', main)}
    ${info('Retirement Date', readableDate(retirement.retirement_date), main)}
    ${info('Reference Requisition', retirement.imprest_approval?.requisition?.requisitionNo || '-', main)}
    ${info('Cost Center', retirement.imprest_approval?.requisition?.cost_center?.name || '-', main)}
  </div>
  <div class="row" style="margin-bottom:10px">
    ${info('Imprest Ledger', retirement.ledger?.name || '-', main)}
    ${info('Approved Amount', money(Number(retirement.imprest_approval?.amount || 0)), main)}
    ${info('Total Retired', money(total), main)}
  </div>
  ${retirement.remarks ? `<div class="row" style="margin-bottom:10px">${info('Remarks', retirement.remarks, main)}</div>` : ''}
  <div style="min-height:220px;margin-bottom:14px"><table>
    <tr>${th('S/N', '7%')}${th('Item Source', '38%')}${th('Description', '31%')}${th(`Amount (${currencyCode})`, '24%', true)}</tr>
    ${rows}
  </table></div>
  <table><tr><td style="width:54%"></td>
    <th style="background:${main};color:${contrast};text-align:right">Total</th>
    <th style="background:${main};color:${contrast};text-align:right">${esc(money(total))}</th>
  </tr></table>`;

  return documentShell({
    organization,
    title: 'IMPREST RETIREMENT',
    number: retirement.retirementNo || '-',
    body,
    withPrintFooter: false,
  });
}
