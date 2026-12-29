import type {
  CustomerInvoiceDetails,
  CustomerInvoiceLine,
} from '../../../api/modules/accounts/customerInvoices/services';
import type { Organization } from '../../../auth/types';
import { readableDate } from '../../dashboard/format';
import { currencyAmount } from '../../pos/counter/salesListItem/invoice/invoiceQueries';
import {
  invoiceMoney,
  standardInvoiceHtml,
  type StandardInvoiceColumn,
  type StandardInvoiceDetail,
} from './standardInvoiceHtml';

export const lineDescription = (item: CustomerInvoiceLine) =>
  item.description || item.product?.name || '';
export const lineAmount = (item: CustomerInvoiceLine) =>
  item.amount ?? (item.quantity ?? 0) * (item.rate ?? 0);
// Web reads measurement_unit?.symbol, which a plain-text unit does not have.
export const lineUnitSymbol = (item: CustomerInvoiceLine) =>
  typeof item.measurement_unit === 'object' && item.measurement_unit
    ? (item.measurement_unit.symbol ?? '')
    : '';

// Amounts print with the invoice's currency when it has one (TZS 1,234.00), plain otherwise.
export const invoiceCurrencyFormatter = (currencyCode?: string) => (value?: number | null) =>
  currencyCode ? currencyAmount(value ?? 0, currencyCode) : invoiceMoney(value);

// Port of live-repo accounts/customerInvoices/CustomerInvoicePDF.jsx: Customer Invoices (Sales
// and Project Payment Claims) on the shared invoice layout, so they look like the Proforma /
// Sales Invoice PDFs. Its labels stay in English like web.
export function customerInvoiceHtml(invoice: CustomerInvoiceDetails, organization: Organization) {
  const format = invoiceCurrencyFormatter(invoice.currency?.code);
  const items = invoice.items ?? [];
  const showQuantities = items.some((item) => item.quantity != null);
  const sourceNo = invoice.source?.claimNo || '';

  const details: StandardInvoiceDetail[] = [
    { label: 'Invoice Date', value: readableDate(invoice.transaction_date, false) },
    ...(invoice.due_date
      ? [{ label: 'Due Date', value: readableDate(invoice.due_date, false) }]
      : []),
    ...(sourceNo ? [{ label: 'Project Payment Claim', value: sourceNo }] : []),
    ...(invoice.internal_reference
      ? [{ label: 'Internal Reference', value: invoice.internal_reference }]
      : []),
    ...(invoice.customer_reference
      ? [{ label: 'Customer Reference', value: invoice.customer_reference }]
      : []),
  ];

  const columns: StandardInvoiceColumn<CustomerInvoiceLine>[] = [
    {
      label: 'Description',
      flex: 3,
      get: (row) =>
        `${lineDescription(row)}${row.kind === 'adjustment' ? ` (${row.adjustment_type})` : ''}`,
    },
    ...(showQuantities
      ? [
          { label: 'Unit', flex: 0.5, get: (row: CustomerInvoiceLine) => lineUnitSymbol(row) },
          {
            label: 'Quantity',
            flex: 1,
            align: 'right' as const,
            get: (row: CustomerInvoiceLine) => (row.quantity != null ? String(row.quantity) : ''),
          },
          {
            label: 'Unit Price',
            flex: 1,
            align: 'right' as const,
            get: (row: CustomerInvoiceLine) => (row.rate != null ? invoiceMoney(row.rate) : ''),
          },
        ]
      : []),
    {
      label: 'Amount',
      flex: 1,
      align: 'right',
      get: (row) => invoiceMoney(lineAmount(row)),
    },
  ];

  const totals = [
    { label: 'Amount', value: format(invoice.amount) },
    ...(invoice.adjustment_amount
      ? [{ label: 'Adjustments', value: format(invoice.adjustment_amount) }]
      : []),
    ...(invoice.vat_amount ? [{ label: 'VAT', value: format(invoice.vat_amount) }] : []),
    { label: 'Net Receivable', value: format(invoice.net_amount) },
    ...(invoice.paid_amount
      ? [
          { label: 'Received', value: format(invoice.paid_amount) },
          { label: 'Balance Due', value: format(invoice.unpaid_amount) },
        ]
      : []),
  ];

  return standardInvoiceHtml({
    organization,
    title: invoice.invoiceNo,
    heading: invoice.vfd_receipt ? 'TAX INVOICE' : 'INVOICE',
    number: invoice.invoiceNo,
    stakeholder: invoice.stakeholder,
    details,
    columns,
    rows: items,
    totals,
    // Journal vouchers that settled part of the invoice (e.g. withholding tax) sit in the same
    // list.
    receipts: [
      ...(invoice.receipts ?? []),
      ...(invoice.journal_vouchers ?? []).map((voucher) => ({
        ...voucher,
        id: `jv-${voucher.id}`,
      })),
    ],
    narration: invoice.narration,
    terms: invoice.terms_and_instructions,
    preparedBy: invoice.creator?.name,
  });
}
