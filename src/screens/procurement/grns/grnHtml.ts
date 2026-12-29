import type { Currency } from '../../../api/modules/masters/types';
import type { GrnDetails } from '../../../api/modules/procurement/grns/services';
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

const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

// toLocaleString('en-US', { minimumFractionDigits: 2 }) as the PDF totals print them.
const minTwo = (value: number) => value.toLocaleString('en-US', { minimumFractionDigits: 2 });

// GRN money totals (GrnOnScreenPreview and GrnPDF compute them the same way).
export function grnTotals(grn: GrnDetails) {
  const exchangeRate = grn.exchange_rate;
  const costFactor = grn.cost_factor;
  return {
    totalAmountBaseCurrency: grn.items.reduce(
      (total, item) => total + costFactor * item.rate * exchangeRate * item.quantity,
      0
    ),
    totalAmount: grn.items.reduce((total, item) => total + item.rate * item.quantity, 0),
    totalAdditionalCosts: grn.additional_costs.reduce(
      (total, cost) => total + cost.amount * cost.exchange_rate,
      0
    ),
  };
}

// Port of live-repo procurement/grns/GrnPDF.jsx. displayAmounts: Accounts:Reports or
// Purchases:Create (any of).
export function grnHtml(
  grn: GrnDetails,
  organization: Organization,
  baseCurrency: Currency | undefined,
  displayAmounts: boolean
) {
  const { main, light, contrast } = documentColors(organization);
  const currencySymbol = grn.currency?.symbol ?? '';
  const base = baseCurrency?.symbol ?? '';
  const exchangeRate = grn.exchange_rate;
  const costFactor = grn.cost_factor;
  const hasCosts = grn.additional_costs.length > 0;
  const { totalAmountBaseCurrency, totalAmount, totalAdditionalCosts } = grnTotals(grn);

  const th = (label: string, flex: number, right = false) =>
    `<th style="background:${main};color:${contrast};width:${flex}%;${right ? 'text-align:right' : ''}">${esc(label)}</th>`;

  const rows = grn.items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const cell = (value: string, right = false) =>
        `<td class="${right ? 'num' : ''}" style="background:${bg}">${esc(value)}</td>`;
      return `<tr>
        ${cell(String(index + 1))}
        ${cell(item.product?.name ?? '')}
        ${cell(item.measurement_unit?.symbol ?? '')}
        ${cell(String(item.quantity), true)}
        ${
          displayAmounts
            ? `${cell(twoDecimals(item.rate), true)}
               ${cell(`${currencySymbol} ${twoDecimals(item.rate * item.quantity)}`, true)}
               ${
                 hasCosts
                   ? `${cell(twoDecimals(costFactor * item.rate * exchangeRate), true)}
                      ${cell(twoDecimals(costFactor * item.rate * exchangeRate * item.quantity), true)}`
                   : ''
               }`
            : ''
        }
      </tr>`;
    })
    .join('');

  const totalRow = displayAmounts
    ? `<tr>
        <th colspan="5" style="background:${main};color:${contrast};text-align:center">TOTAL</th>
        <th style="background:${main};color:${contrast};text-align:right">${esc(`${currencySymbol}${minTwo(totalAmount)}`)}</th>
        ${
          hasCosts
            ? `<th style="background:${main};color:${contrast}"></th>
               <th style="background:${main};color:${contrast};text-align:right">${esc(minTwo(totalAmountBaseCurrency))}</th>`
            : ''
        }
      </tr>`
    : '';

  const costRows = grn.additional_costs
    .map((cost, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      return `<tr>
        <td style="background:${bg}">${esc(`${cost.name ?? ''}${cost.vat_exempted ? ' (VAT Exempt)' : ''}`)}</td>
        <td class="num" style="background:${bg}">${esc(String(cost.exchange_rate))}</td>
        <td class="num" style="background:${bg}">${esc(`${cost.currency?.symbol ?? ''}  ${minTwo(cost.amount)}`)}</td>
      </tr>`;
    })
    .join('');

  const additionalCosts =
    displayAmounts && hasCosts
      ? `<div class="row" style="margin-top:30px">
          <div style="flex:1"></div>
          <div style="flex:1"><table>
            <tr>${th('Additional Costs', 40)}${th('Exchange Rate', 30)}${th('Amount', 30)}</tr>
            ${costRows}
            <tr>
              <th colspan="2" style="background:${main};color:${contrast};text-align:center">${esc(`TOTAL Additional Costs (${base})`)}</th>
              <th style="background:${main};color:${contrast};text-align:right">${esc(minTwo(totalAdditionalCosts))}</th>
            </tr>
          </table></div>
        </div>`
      : '';

  const goodsValue = displayAmounts
    ? `<div class="row" style="margin-top:10px">
        <div style="flex:1"></div>
        <div style="flex:1"><table><tr>
          <th style="background:${main};color:${contrast};text-align:center;width:70%">${esc(`Total Value of Goods (${base})`)}</th>
          <th style="background:${main};color:${contrast};text-align:right">${esc(minTwo(totalAmountBaseCurrency))}</th>
        </tr></table></div>
      </div>`
    : '';

  // WEB-QUIRK: the Cost Center block shows whenever the order carries a cost_centers list
  // (even an empty one), printing the GRN's own cost center (blank when it has none).
  const body = `
  <div class="row" style="margin-top:10px">
    ${info('Date Received:', readableDate(grn.date_received), main)}
    ${grn.reference ? info('Reference:', grn.reference, main) : ''}
    ${info('Currency:', grn.currency?.name ?? '', main)}
    ${grn.currency?.id > 1 && displayAmounts ? info('Exchange Rate:', String(exchangeRate), main) : ''}
    ${grn.cost_factor > 1 && displayAmounts ? info('Cost Factor:', String(costFactor), main) : ''}
  </div>
  <div class="row" style="margin-top:5px;margin-bottom:10px">
    ${info('Supplier:', grn.order?.stakeholder?.name ?? '', main)}
    ${info('Receiving Store:', grn.store?.name ?? '', main)}
    ${grn.order?.cost_centers ? info('Cost Center:', grn.cost_center?.name ?? '', main) : ''}
  </div>
  <div style="min-height:130px"><table>
    <tr>
      ${th('S/N', 4)}${th('Product/Service', 26)}${th('Unit', 6)}${th('Quantity', 10, true)}
      ${
        displayAmounts
          ? `${th('Unit Price', 10, true)}${th('Amount', 16, true)}${
              hasCosts
                ? `${th(`Cost P.U(${base})`, 14, true)}${th(`Amount(${base})`, 14, true)}`
                : ''
            }`
          : ''
      }
    </tr>
    ${rows}
    ${totalRow}
  </table></div>
  ${additionalCosts}
  ${goodsValue}
  <div class="row" style="margin-top:50px">
    <div style="flex:0.8">
      ${
        grn.remarks
          ? `<div class="min" style="color:${main};font-weight:bold">Remarks:</div>
             <div class="min">${esc(grn.remarks)}</div>`
          : ''
      }
    </div>
    <div style="flex:0.2">
      <div class="min" style="color:${main};font-weight:bold">Received By:</div>
      <div class="min">${esc(grn.creator?.name ?? '')}</div>
    </div>
  </div>
  ${poweredBy(organization)}`;

  return documentShell({
    organization,
    title: 'GOODS RECEIVED NOTE',
    number: grn.grnNo,
    body,
    withPrintFooter: false,
  });
}
