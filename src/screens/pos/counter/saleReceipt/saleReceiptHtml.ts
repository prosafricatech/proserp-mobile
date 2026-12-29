import type { VfdReceipt } from '../../../../api/modules/pos/counter/types';
import type { SaleItem, SalesOrder } from '../../../../api/modules/pos/sales/types';
import type { Organization } from '../../../../auth/types';
import { esc } from '../../../../components/documents/documentHtml';
import { qrSvgMarkup } from '../../../../lib/qrCode';
import { readableDate } from '../../../dashboard/format';
import {
  currencyTwoDecimals,
  thermalCentered,
  thermalDocument,
  thermalLine,
  thermalPair,
  twoDecimals,
} from '../saleHtml';

// The sale's VFD receipt once it has been posted to TRA (web types it on the Sale interface).
export const vfdReceiptOf = (sale: SalesOrder) => (sale.vfd_receipt || null) as VfdReceipt | null;

// Web SaleReceiptPDF / SaleReceiptOnScreen / ReceiptPreviewOnScreen: VAT applies to the items
// whose own vat_exempted flag is not 1, and the receipt total adds that VAT to the amount.
export function receiptTotals(sale: SalesOrder) {
  const totalForVat = (sale.sale_items ?? [])
    .filter((item) => item.vat_exempted !== 1)
    .reduce((total, item) => total + item.rate * item.quantity, 0);
  const vatAmount = (totalForVat * sale.vat_percentage) / 100;
  return { vatAmount, totalWithVat: sale.amount + vatAmount };
}

export const receiptVatFactor = (sale: SalesOrder, item: SaleItem) =>
  1 + (item?.vat_exempted !== 1 ? sale.vat_percentage * 0.01 : 0);

// Web prints the VAT-inclusive unit price with a bare toLocaleString().
export const receiptUnitPrice = (sale: SalesOrder, item: SaleItem) =>
  (item.rate * receiptVatFactor(sale, item)).toLocaleString('en-US');

// "TIN:" right-aligned next to its value, as on web's 80mm receipt header.
const organizationPair = (label: string, value: string) =>
  `<div class="row"><div class="cell min bold right">${esc(label)}</div><div class="cell min">&nbsp;${esc(value)}</div></div>`;

// Port of live-repo pos/counter/saleReceipt/SaleReceiptPDF.tsx: the 80mm receipt, a legal
// receipt with TRA's verification code and QR code once the sale is posted to the VFD.
export function saleReceiptHtml(sale: SalesOrder, organization: Organization) {
  const vfd = vfdReceiptOf(sale);
  const stakeholder = sale.stakeholder;
  const currencyCode = sale.currency?.code;
  const { vatAmount } = receiptTotals(sale);

  const organizationInfo = `
    ${
      organization.logo_path
        ? `<div class="row" style="justify-content:center"><img class="logo" src="${esc(organization.logo_path)}" /></div>`
        : ''
    }
    ${thermalCentered(esc(organization.name), 'mid bold')}
    ${organization.address ? thermalCentered(esc(organization.address)) : ''}
    ${organization.tin ? organizationPair('TIN:', organization.tin) : ''}
    ${organization.settings?.vrn ? organizationPair('VRN:', organization.settings.vrn) : ''}
    ${organization.phone ? organizationPair('Phone:', organization.phone) : ''}
    ${
      organization.tra_serial_number
        ? organizationPair('Serial Number:', organization.tra_serial_number)
        : ''
    }
    ${organization.email ? thermalCentered(esc(organization.email)) : ''}
    ${thermalCentered(esc(sale.sales_outlet?.name), 'min bold')}
    ${thermalLine()}`;

  const receiptInfo = `
    ${thermalPair('Receipt No.', sale.saleNo)}
    ${thermalPair('Date', readableDate(vfd ? vfd.created_at : sale.transaction_date))}
    ${vfd ? thermalPair('Time', vfd.receipt_time) : ''}
    ${sale.reference ? thermalPair('Reference', sale.reference) : ''}
    ${thermalLine()}`;

  const customerTin = vfd?.customer_tin || stakeholder?.tin;
  const customerVrn = vfd?.customer_vrn || stakeholder?.vrn;
  const customerInfo = `
    ${thermalPair('Customer Name', vfd?.customer_name || stakeholder?.name || '')}
    ${customerTin ? thermalPair('Customer TIN', customerTin) : ''}
    ${customerVrn ? thermalPair('Customer VRN', customerVrn) : ''}
    ${stakeholder?.email ? thermalPair('Email', stakeholder.email) : ''}
    ${stakeholder?.phone ? thermalPair('Phone', stakeholder.phone) : ''}
    ${thermalLine()}`;

  const items = (sale.sale_items ?? [])
    .map(
      (item) => `
        <div class="row"><div class="cell min">${esc(item.product?.name)}</div></div>
        <div class="row">
          <div class="min" style="flex:3">${esc(
            `${item.quantity} ${item.measurement_unit?.symbol ?? ''} X ${receiptUnitPrice(sale, item)}`
          )}</div>
          <div class="min right" style="flex:1">${twoDecimals(
            item.quantity * item.rate * receiptVatFactor(sale, item)
          )}</div>
        </div>
        ${thermalLine()}`
    )
    .join('');

  const totals = `
    ${thermalPair('TOTAL', currencyTwoDecimals(sale.amount, currencyCode))}
    ${
      sale.vat_percentage > 0
        ? `${thermalPair('VAT', currencyTwoDecimals(vatAmount, currencyCode))}
           ${thermalPair('Total (VAT Incl.)', currencyTwoDecimals(sale.amount + vatAmount, currencyCode))}`
        : ''
    }
    ${thermalLine(10)}`;

  const verification = vfd
    ? `
      ${thermalCentered('Receipt Verification Code', 'min bold')}
      ${thermalCentered(esc(vfd.verification_code))}
      <div class="row" style="justify-content:center;margin-bottom:10px">${qrSvgMarkup(
        vfd.verification_url,
        100
      )}</div>`
    : '';

  const body = `
    ${vfd ? thermalCentered('*** START OF LEGAL RECEIPT ***', 'min bold', 'margin-bottom:10px') : ''}
    ${organizationInfo}
    ${receiptInfo}
    ${customerInfo}
    ${items}
    ${totals}
    ${verification}
    ${thermalCentered(`Served by: ${esc(sale.creator?.name || '-')}`, 'min', 'margin-bottom:10px')}
    ${thermalCentered('Powered by: proserp.co.tz', 'micro', 'margin-bottom:15px')}
    ${vfd ? thermalCentered('*** END OF LEGAL RECEIPT ***', 'min bold') : ''}`;

  return thermalDocument(vfd ? `Receipt ${vfd.verification_code}` : `Receipt ${sale.saleNo}`, body);
}
