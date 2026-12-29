import type { SaleReceiptRow } from '../../../api/modules/pos/counter/types';
import type { SalesOrder } from '../../../api/modules/pos/sales/types';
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

// Web draws the sale with @react-pdf/renderer (SalePDF.tsx); mobile writes the same layout as
// HTML for the WebView and expo-print. Labels stay in English like web's PDF.

// 80mm x 297mm, the page web gives react-pdf for thermal printers (in points).
export const THERMAL_PAGE = { width: 80 * 2.83465, height: 297 * 2.83465 };

export const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

// Web: value.toLocaleString('en-US', { style: 'currency', currency: code }).
export const saleCurrency = (value: number, code?: string) => {
  try {
    return value.toLocaleString('en-US', { style: 'currency', currency: code });
  } catch {
    return `${code ?? ''} ${twoDecimals(value)}`.trim();
  }
};

// Web formatCurrency() of the receipt and the on-screen previews: always two decimals.
export const currencyTwoDecimals = (value: number, code?: string) => {
  try {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    return `${code ?? ''} ${twoDecimals(value)}`.trim();
  }
};

export type StatementRow = SaleReceiptRow & { balance: number };

// Web order statement: the order total less each receipt in turn.
export function orderStatementRows(sale: SalesOrder, receipts?: SaleReceiptRow[]) {
  let runningBalance = sale.amount + sale.vat_amount;
  return (receipts ?? []).map((receipt): StatementRow => {
    runningBalance -= receipt.amount;
    return { ...receipt, balance: runningBalance };
  });
}

const OUTSTANDING_STYLE = 'color:red;font-weight:bold;';

// ---------- 80mm (thermal) pieces, shared with the receipt ----------

export function thermalDocument(title: string, body: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>
  @page { size: 80mm 297mm; margin: 0; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; }
  .page { max-width: 80mm; margin: 0 auto; padding: 10px; box-sizing: border-box; }
  .row { display: flex; flex-direction: row; }
  .cell { flex: 1; }
  .right { text-align: right; }
  .center { text-align: center; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .micro { font-size: 7px; padding: 0.5px; }
  .bold { font-weight: bold; }
  .line { flex: 1; border-bottom: 1.5px solid #000; margin-bottom: 1px; }
  .logo { max-width: 130px; max-height: 70px; }
  .sign { border-bottom: 1px solid #000; height: 14px; }
  .footer { text-align: center; font-size: 9px; margin-top: 20px; }
</style></head>
<body><div class="page">${body}</div></body></html>`;
}

// A bold label on the left and its value on the right.
export const thermalPair = (label: string, value: string, valueStyle = '') =>
  `<div class="row"><div class="cell min bold">${esc(label)}</div><div class="cell min right" style="${valueStyle}">${esc(value)}</div></div>`;

export const thermalCentered = (content: string, className = 'min', style = '') =>
  `<div class="row center" style="${style}"><div class="cell ${className}">${content}</div></div>`;

export const thermalLine = (marginBottom = 0) =>
  `<div class="row" style="margin-bottom:${marginBottom}px"><div class="line"></div></div>`;

// Web PdfLogo: the logo, or the organization's name when it has none.
const pdfLogo = (organization: Organization) =>
  organization.logo_path
    ? `<img class="logo" src="${esc(organization.logo_path)}" />`
    : `<div class="major">${esc(organization.name)}</div>`;

// ---------- A4 ----------

// Port of live-repo components/pdf/DocumentStakeholders.tsx with SUPPLIER / CLIENT labels.
function documentStakeholders(sale: SalesOrder, organization: Organization) {
  const { main, contrast } = documentColors(organization);
  // Web DocumentStakeholders: the letterhead can hide the organization's contacts and tax
  // numbers; with both hidden its column is left empty.
  const { hideContacts, hideTaxNumbers } = getLetterhead(organization);
  const showOrganization = !(hideContacts && hideTaxNumbers);
  const stakeholder = sale.stakeholder;
  const header = (label: string) =>
    `<div style="font-size:10px;font-weight:bold;padding:4px;text-align:left;background:${main};color:${contrast}">${esc(label)}</div>`;
  const lines = (values: (string | false | null | undefined)[]) =>
    values
      .filter(Boolean)
      .map((value) => `<div class="min">${esc(value)}</div>`)
      .join('');

  return `<div class="row" style="margin-bottom:10px">
    <div style="flex:2;padding:2px">
      ${
        showOrganization
          ? `${header('SUPPLIER')}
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
    <div style="flex:1"></div>
    <div style="flex:2;padding:1px;text-align:right">
      ${header('CLIENT')}
      ${lines([
        stakeholder?.name,
        stakeholder?.tin && `TIN: ${stakeholder.tin}`,
        stakeholder?.vrn && `VRN: ${stakeholder.vrn}`,
        stakeholder?.phone && `Phone: ${stakeholder.phone}`,
        stakeholder?.email,
        stakeholder?.address,
      ])}
    </div>
  </div>`;
}

// Blank lines to sign on, with their labels under them.
const signatureBlock = (fields: { label: string; flex: number }[], color: string, margin: number) =>
  `<div class="row" style="margin-top:${margin}px">${fields
    .map(
      (field) =>
        `<div style="flex:${field.flex};padding:2px"><div class="sign" style="margin-right:12px"></div><div class="min" style="color:${color}">${esc(field.label)}</div></div>`
    )
    .join('')}</div>`;

function orderStatementA4(sale: SalesOrder, rows: StatementRow[], organization: Organization) {
  const { main, contrast } = documentColors(organization);
  const currencyCode = sale.currency?.code;
  const grandTotal = sale.amount + sale.vat_amount;
  const cell = (content: string, extra = '') =>
    `<td style="font-size:8px;padding:2px;border-top:1px solid #000;${extra}">${content}</td>`;
  const head = (label: string, width: string, right = false) =>
    `<td style="font-size:8px;font-weight:bold;padding:2px;background:#acacac;width:${width};${right ? 'text-align:right' : ''}">${esc(label)}</td>`;
  const orderAmountStyle =
    rows.length === 0 && Math.abs(grandTotal) >= 0.01 ? `${OUTSTANDING_STYLE}font-size:12px;` : '';

  return `<table style="margin-top:15px;border-collapse:collapse">
    <tr><td colspan="5" style="font-size:8px;font-weight:bold;padding:2px;text-align:center;background:${main};color:${contrast}">ORDER STATEMENT</td></tr>
    <tr>${head('Date', '17%')}${head('Receipt No.', '17%')}${head('Received In', '20%')}${head('Amount', '23%', true)}${head('Balance', '23%', true)}</tr>
    <tr>${cell('Order Amount', 'font-style:italic')}${cell('')}${cell('')}${cell('')}${cell(
      esc(saleCurrency(grandTotal, currencyCode)),
      `text-align:right;${orderAmountStyle}`
    )}</tr>
    ${rows
      .map((row, index) => {
        const outstanding = index === rows.length - 1 && Math.abs(row.balance) >= 0.01;
        return `<tr>${cell(esc(readableDate(row.transaction_date)))}${cell(esc(row.voucherNo))}${cell(
          esc(row.debit_ledger?.name || 'N/A')
        )}${cell(esc(saleCurrency(row.amount, currencyCode)), 'text-align:right')}${cell(
          esc(saleCurrency(row.balance, currencyCode)),
          `text-align:right;${outstanding ? `${OUTSTANDING_STYLE}font-size:12px;` : ''}`
        )}</tr>`;
      })
      .join('')}
    ${rows.length === 0 ? `<tr><td colspan="5" style="font-size:8px;padding:2px;border-top:1px solid #000">No Receipts Found</td></tr>` : ''}
  </table>`;
}

function saleA4(
  sale: SalesOrder,
  organization: Organization,
  showStatement: boolean,
  rows: StatementRow[]
) {
  const { main, light, contrast } = documentColors(organization);
  const currencyCode = sale.currency?.code;
  const items = sale.sale_items ?? [];
  const hasVat = sale.vat_percentage > 0;

  const head = (label: string, width: number, right = false) =>
    `<th style="background:${main};color:${contrast};width:${width}%;${right ? 'text-align:right' : ''}">${esc(label)}</th>`;
  const totalRow = (label: string, value: string, marginTop: number) =>
    `<tr><td style="width:52%;padding-top:${marginTop}px"></td><th style="background:${main};color:${contrast};width:23%;text-align:right">${esc(label)}</th><th style="background:${main};color:${contrast};text-align:right">${esc(value)}</th></tr>`;

  const itemRows = items
    .map((item, index) => {
      const bg = index % 2 === 0 ? '#FFFFFF' : light;
      // WEB-QUIRK: the A4 layout checks the product's vat_exempted flag, while the 80mm layout
      // checks the sale item's own flag (both kept as on web).
      const vatFactor = !item.product?.vat_exempted ? sale.vat_percentage * 0.01 : 0;
      return `<tr>
        <td style="background:${bg}">${index + 1}</td>
        <td style="background:${bg}"><div>${esc(item.product?.name)}</div>${item.description ? `<div>(${esc(item.description)})</div>` : ''}</td>
        <td style="background:${bg}">${esc(item.measurement_unit?.symbol || '')}</td>
        <td class="num" style="background:${bg}">${esc(item.quantity)}</td>
        <td class="num" style="background:${bg}">${twoDecimals(item.rate)}</td>
        ${hasVat ? `<td class="num" style="background:${bg}">${twoDecimals(vatFactor * item.rate)}</td>` : ''}
        <td class="num" style="background:${bg}">${twoDecimals(item.quantity * item.rate * (1 + vatFactor))}</td>
      </tr>`;
    })
    .join('');

  const body = `
  ${documentStakeholders(sale, organization)}
  <div class="row" style="margin-bottom:10px">
    ${info('Sale Date & Time', readableDate(sale.transaction_date, true), main)}
    ${info('Outlet', sale.sales_outlet?.name ?? '', main)}
    ${sale.sales_person ? info('Sales Person', sale.sales_person, main) : ''}
    ${info('Served By', sale.creator?.name ?? '', main)}
  </div>
  <table>
    <tr>
      ${head('S/N', 4)}${head('Product/Service', 36)}${head('Unit', 6)}${head('Quantity', 10)}
      ${head(`Price${sale.vat_percentage ? ' (Excl.)' : ''}`, 14, true)}
      ${hasVat ? head('VAT', 12, true) : ''}
      ${head(`Amount${sale.vat_percentage ? ' (Incl.)' : ''}`, 18, true)}
    </tr>
    ${itemRows}
  </table>
  <table class="totals" style="margin-top:15px">
    ${totalRow('Total', saleCurrency(sale.amount, currencyCode), 0)}
    ${hasVat ? totalRow('VAT', saleCurrency(sale.vat_amount, currencyCode), 4) : ''}
    ${
      hasVat
        ? totalRow(
            'Grand Total (VAT Incl.)',
            saleCurrency(sale.amount + sale.vat_amount, currencyCode),
            4
          )
        : ''
    }
  </table>
  ${showStatement ? orderStatementA4(sale, rows, organization) : ''}
  ${signatureBlock(
    [
      { label: 'Name', flex: 3 },
      { label: 'Signature', flex: 1.5 },
      { label: 'Date', flex: 1.5 },
    ],
    main,
    30
  )}
  ${poweredBy(organization)}`;

  return documentShell({
    organization,
    title: 'SALES ORDER',
    number: sale.saleNo,
    subtitle: sale.reference ? `Ref: ${sale.reference}` : undefined,
    body,
    withPrintFooter: false,
  });
}

// ---------- 80mm ----------

function orderStatementThermal(sale: SalesOrder, rows: StatementRow[]) {
  const currencyCode = sale.currency?.code;
  const grandTotal = sale.amount + sale.vat_amount;
  const orderAmountStyle =
    rows.length === 0 && Math.abs(grandTotal) >= 0.01 ? `${OUTSTANDING_STYLE}font-size:11px;` : '';

  return `
    ${thermalCentered('ORDER STATEMENT', 'min bold')}
    ${thermalPair('Order Amount', saleCurrency(grandTotal, currencyCode), orderAmountStyle)}
    ${thermalLine()}
    ${rows
      .map((row, index) => {
        const outstanding = index === rows.length - 1 && Math.abs(row.balance) >= 0.01;
        return `
          ${thermalPair(row.voucherNo, readableDate(row.transaction_date))}
          ${thermalPair('Received In', row.debit_ledger?.name || 'N/A')}
          ${thermalPair('Amount', saleCurrency(row.amount, currencyCode))}
          ${thermalPair(
            'Balance',
            saleCurrency(row.balance, currencyCode),
            outstanding ? `${OUTSTANDING_STYLE}font-size:11px;` : ''
          )}
          ${thermalLine()}`;
      })
      .join('')}
    ${rows.length === 0 ? `<div class="row"><div class="cell min">No Receipts Found</div></div>` : ''}`;
}

function saleThermal(
  sale: SalesOrder,
  organization: Organization,
  showStatement: boolean,
  rows: StatementRow[]
) {
  const currencyCode = sale.currency?.code;
  const stakeholder = sale.stakeholder;
  const items = sale.sale_items ?? [];

  const contact = (values: [string, string | null | undefined][]) =>
    values
      .filter(([, value]) => !!value)
      .map(([label, value]) => thermalPair(label, String(value)))
      .join('');

  const itemRows = items
    .map((item) => {
      // WEB-QUIRK: the 80mm layout checks the sale item's vat_exempted flag (see the A4 layout).
      const factor = 1 + (item?.vat_exempted !== 1 ? sale.vat_percentage * 0.01 : 0);
      return `
        <div class="row"><div class="cell">
          <div class="min">${esc(item.product?.name)}</div>
          ${item.description ? `<div class="min">(${esc(item.description)})</div>` : ''}
        </div></div>
        <div class="row">
          <div class="min" style="flex:3">${esc(
            `${item.quantity} ${item.measurement_unit?.symbol || ''} X ${twoDecimals(item.rate * factor)}`
          )}</div>
          <div class="min right" style="flex:1">${twoDecimals(item.quantity * item.rate * factor)}</div>
        </div>
        ${thermalLine()}`;
    })
    .join('');

  const body = `
  <div class="row" style="justify-content:center">${pdfLogo(organization)}</div>
  ${thermalCentered('SALES ORDER', 'mid bold')}
  ${thermalCentered(esc(sale.saleNo))}
  ${sale.reference ? thermalCentered(`Ref: ${esc(sale.reference)}`) : ''}
  ${thermalLine()}

  ${thermalPair('Sale Date & Time', readableDate(sale.transaction_date, true))}
  ${thermalPair('Outlet', sale.sales_outlet?.name ?? '')}
  ${sale.sales_person ? thermalPair('Sales Person', sale.sales_person) : ''}
  ${thermalPair('Served By', sale.creator?.name ?? '')}
  ${thermalLine()}

  ${thermalCentered('SUPPLIER', 'min bold')}
  ${thermalCentered(esc(organization.name), 'mid bold')}
  ${organization.address ? thermalCentered(esc(organization.address)) : ''}
  ${contact([
    ['TIN', organization.tin],
    ['VRN', organization.settings?.vrn],
    ['Phone', organization.phone],
    ['Email', organization.email],
  ])}
  ${thermalLine()}

  ${thermalCentered('CLIENT', 'min bold')}
  ${thermalCentered(esc(stakeholder?.name), 'mid bold')}
  ${stakeholder?.address ? thermalCentered(esc(stakeholder.address)) : ''}
  ${contact([
    ['TIN', stakeholder?.tin],
    ['VRN', stakeholder?.vrn],
    ['Phone', stakeholder?.phone],
    ['Email', stakeholder?.email],
  ])}
  ${thermalLine()}

  ${itemRows}

  ${thermalPair('TOTAL', saleCurrency(sale.amount, currencyCode))}
  ${
    sale.vat_percentage > 0
      ? `${thermalPair('VAT', saleCurrency(sale.vat_amount, currencyCode))}
         ${thermalPair(
           'Grand Total (VAT Incl.)',
           saleCurrency(sale.amount + sale.vat_amount, currencyCode)
         )}`
      : ''
  }
  ${thermalLine(10)}

  ${
    sale.remarks
      ? `<div class="row"><div class="cell"><div class="min bold">Remarks</div><div class="min">${esc(sale.remarks)}</div></div></div>
         ${thermalLine(10)}`
      : ''
  }

  ${showStatement ? orderStatementThermal(sale, rows) : ''}

  ${signatureBlock([{ label: 'Name', flex: 3 }], '#000', 20)}
  ${signatureBlock(
    [
      { label: 'Signature', flex: 1.5 },
      { label: 'Date', flex: 1.5 },
    ],
    '#000',
    15
  )}
  <div class="footer">Powered by: proserp.co.tz</div>`;

  return thermalDocument(sale.saleNo, body);
}

// Port of live-repo pos/counter/SalePDF.tsx: the A4 sales order, or the 80mm one for thermal
// printers, each optionally followed by the order statement.
export function saleHtml(
  sale: SalesOrder,
  organization: Organization,
  options: { thermalPrinter: boolean; showStatement: boolean; saleReceipts?: SaleReceiptRow[] }
) {
  const rows = options.showStatement ? orderStatementRows(sale, options.saleReceipts) : [];
  return options.thermalPrinter
    ? saleThermal(sale, organization, options.showStatement, rows)
    : saleA4(sale, organization, options.showStatement, rows);
}
