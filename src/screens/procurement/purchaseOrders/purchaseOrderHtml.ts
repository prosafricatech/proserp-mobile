import type { PurchaseOrder } from '../../../api/modules/procurement/purchaseOrders/services';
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

const currencyAmount = (value: number, code: string) => {
  try {
    return value.toLocaleString('en-US', { style: 'currency', currency: code });
  } catch {
    return `${code} ${twoDecimals(value)}`;
  }
};

// Port of live-repo components/pdf/DocumentStakeholders.tsx ("ORDER FROM" / "SUPPLIER").
function stakeholdersBlock(order: PurchaseOrder, organization: Organization) {
  const { main, contrast } = documentColors(organization);
  // Web DocumentStakeholders: the letterhead can hide the organization's contacts and tax
  // numbers; with both hidden its column is left empty.
  const { hideContacts, hideTaxNumbers } = getLetterhead(organization);
  const showOrganization = !(hideContacts && hideTaxNumbers);
  const stakeholder = order.stakeholder ?? {};
  const lines = (values: (string | false | null | undefined)[]) =>
    values
      .filter(Boolean)
      .map((value) => `<div class="min">${esc(String(value))}</div>`)
      .join('');
  const header = (label: string) =>
    `<div class="mid" style="background:${main};color:${contrast};font-weight:bold">${esc(label)}</div>`;

  return `<div class="row" style="margin-bottom:10px;gap:10px">
    <div style="flex:1">
      ${
        showOrganization
          ? `${header('ORDER FROM')}
      ${lines([
        !hideContacts && organization.name,
        !hideTaxNumbers && organization.tin && `TIN: ${organization.tin}`,
        !hideTaxNumbers && organization.settings?.vrn && `VRN: ${organization.settings.vrn}`,
        !hideContacts && organization.phone && `Phone: ${organization.phone}`,
        !hideContacts && organization.email,
        !hideContacts && organization.address,
      ])}`
          : ''
      }
    </div>
    <div style="flex:1">
      ${header('SUPPLIER')}
      ${lines([
        stakeholder.name,
        stakeholder.tin && `TIN: ${stakeholder.tin}`,
        stakeholder.vrn && `VRN: ${stakeholder.vrn}`,
        stakeholder.phone && `Phone: ${stakeholder.phone}`,
        stakeholder.email,
        stakeholder.address,
      ])}
      ${
        order.paid_from
          ? `<div class="min"><span style="color:${main}">Paid From: </span>${esc(order.paid_from.name ?? '')}</div>`
          : ''
      }
    </div>
  </div>`;
}

// Port of live-repo procurement/purchases/PurchaseOrderPDF.jsx (also used for the on-screen view).
export function purchaseOrderHtml(
  order: PurchaseOrder,
  organization: Organization,
  withPrices: boolean
) {
  const { main, light, contrast } = documentColors(organization);
  const currencyCode = order.currency?.code || order.currency?.name || 'N/A';
  const items = order.purchase_order_items ?? [];
  const vatAmount = items.reduce(
    (total, item) => total + item.rate * item.quantity * item.vat_percentage * 0.01,
    0
  );
  const productsTotal = items.reduce(
    (total, item) => total + Number(item.rate || 0) * Number(item.quantity || 0),
    0
  );
  const additionalCosts = order.additional_costs ?? [];
  const totalAdditionalCosts = additionalCosts.reduce(
    (total, cost) => total + Number(cost?.amount || 0),
    0
  );

  const th = (label: string, flex: number) =>
    `<th style="background:${main};color:${contrast};width:${flex * 10}%">${esc(label)}</th>`;
  const totalLine = (label: string, value: string) => `<tr>
      <td style="width:50%"></td>
      <th style="background:${main};color:${contrast};width:22%">${esc(label)}</th>
      <th style="background:${main};color:${contrast};text-align:right">${esc(value)}</th>
    </tr>`;

  const rows = items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      const prices = withPrices
        ? `<td class="num" style="background:${bg}">${twoDecimals(item.rate)}</td>
          ${
            vatAmount > 0
              ? `<td class="num" style="background:${bg}">${twoDecimals(item.rate * item.vat_percentage * 0.01)}</td>`
              : ''
          }
          <td class="num" style="background:${bg}">${twoDecimals(
            item.rate * item.quantity * (1 + item.vat_percentage * 0.01)
          )}</td>`
        : '';
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}">${esc(item.product?.name ?? '')}</td>
        <td style="background:${bg}">${esc(item.measurement_unit?.symbol ?? '')}</td>
        <td class="num" style="background:${bg}">${item.quantity}</td>
        ${prices}
      </tr>`;
    })
    .join('');

  const costRows = additionalCosts
    .map((cost, index) => {
      const label =
        (cost.credit_ledger_name ||
          cost.ledger?.name ||
          cost.name ||
          `Additional Cost ${index + 1}`) + (cost.vat_exempted ? ' (VAT Exempt)' : '');
      const costCurrency = cost.currency?.code || cost.currency_name || currencyCode || '';
      const amount = Number(cost.amount || 0).toLocaleString('en-US', {
        maximumFractionDigits: 2,
      });
      return totalLine(label, `${costCurrency} ${amount}`.trim());
    })
    .join('');

  const totals = withPrices
    ? `<table style="margin-top:10px">
        ${totalLine('Total', currencyAmount(productsTotal, currencyCode))}
        ${costRows}
        ${vatAmount > 0 ? totalLine('VAT', currencyAmount(vatAmount, currencyCode)) : ''}
        ${
          vatAmount > 0 || totalAdditionalCosts > 0
            ? totalLine(
                'Grand Total',
                currencyAmount(productsTotal + vatAmount + totalAdditionalCosts, currencyCode)
              )
            : ''
        }
      </table>`
    : '';

  const closures = order.closures?.length
    ? `<div style="margin-top:20px;margin-bottom:50px">
        <div class="mid">Closing Details</div>
        <table>
          <tr>${th('S/N', 0.5)}${th('Date', 2)}${th('Done By', 3.5)}${th('Remarks', 3.5)}</tr>
          ${order.closures
            .map((closure, index) => {
              const bg = index % 2 === 0 ? '#FFFFFF' : light;
              return `<tr>
                <td style="background:${bg}">${index + 1}</td>
                <td style="background:${bg}">${esc(readableDate(closure.datetime_closed, true))}</td>
                <td style="background:${bg}">${esc(closure.creator?.name ?? '')}</td>
                <td style="background:${bg}">${esc(closure.closing_remarks ?? '-')}</td>
              </tr>`;
            })
            .join('')}
        </table>
      </div>`
    : '';

  const body = `
  ${stakeholdersBlock(order, organization)}
  <div class="row" style="margin-bottom:10px">
    ${info('Order Date', readableDate(order.order_date), main)}
    ${order.date_required ? info('Date required', readableDate(order.date_required), main) : ''}
    ${
      order.cost_centers
        ? info('Purchase For', order.cost_centers.map((center) => center.name).join(','), main)
        : ''
    }
    ${info('Currency', currencyCode, main)}
    ${Number(order.currency_id) > 1 ? info('Exchange Rate', String(order.exchange_rate ?? ''), main) : ''}
  </div>
  ${
    order.reference || order.requisitionNo
      ? `<div class="row" style="margin-bottom:10px">
          <div class="info">
            <div class="min" style="color:${main}">Reference</div>
            <div class="min">${esc(order.reference ?? '')}</div>
            <div class="min">${esc(order.requisitionNo ?? '')}</div>
          </div>
        </div>`
      : ''
  }
  <div class="items"><table>
    <tr>
      ${th('S/N', 0.3)}${th('Product/Service', 4)}${th('Unit', 0.5)}${th('Quantity', 0.8)}
      ${
        withPrices
          ? `${th(`Price ${vatAmount > 0 ? ' (Excl. )' : ''}`, 1.2)}${vatAmount > 0 ? th('VAT', 1) : ''}${th(
              `Amount ${vatAmount > 0 ? ' (Incl. )' : ''}`,
              1.5
            )}`
          : ''
      }
    </tr>
    ${rows}
  </table></div>
  ${totals}
  ${order.terms_of_payment ? `<div class="row" style="margin-top:10px">${info('Payment Terms', order.terms_of_payment, main)}</div>` : ''}
  ${order.remarks ? `<div class="row" style="margin-top:${order.terms_of_payment ? 5 : 10}px">${info('Remarks', order.remarks, main)}</div>` : ''}
  <div class="row" style="margin-top:50px">
    <div style="flex:0.8"></div>
    <div style="flex:0.2">${info('Created By:', order.creator?.name ?? '', main)}</div>
  </div>
  ${closures}
  ${poweredBy(organization)}`;

  return documentShell({
    organization,
    title: 'PURCHASE ORDER',
    number: order.orderNo,
    // The PDF shows CLOSED only when a closed order has closure records.
    watermark: order.status === 'Closed' && order.closures?.length ? 'CLOSED' : undefined,
    body,
    withPrintFooter: false,
  });
}
