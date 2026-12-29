import type {
  FuelVoucherInvoice,
  FuelVoucherLine,
} from '../../../api/modules/fuelStations/fuelVoucherInvoices/services';
import type { Organization } from '../../../auth/types';
import { dictionary } from '../../../i18n';
import { invoiceCurrencyFormatter } from '../../accounts/customerInvoices/customerInvoiceHtml';
import {
  invoiceMoney,
  standardInvoiceHtml,
  type StandardInvoiceDetail,
  type StandardInvoiceTotal,
} from '../../accounts/customerInvoices/standardInvoiceHtml';
import { readableDate } from '../../dashboard/format';

// Unlike the other invoice documents, web hands these the active dictionary.
const t = dictionary.accountsExtra.billsInvoices.fuelVoucherInvoices;

// ---- Port of live-repo fuelStation/reports/fuelVoucherInvoices/fuelInvoiceCommon.js ----------

// The small label/value row under the parties, shared by the Summary and Detailed versions.
export const fuelInvoiceDetails = (invoice: FuelVoucherInvoice): StandardInvoiceDetail[] => [
  { label: t.invoiceDate, value: readableDate(invoice.invoice_date, false) },
  ...(invoice.due_date ? [{ label: t.dueDate, value: readableDate(invoice.due_date, false) }] : []),
  ...(invoice.from_date && invoice.to_date
    ? [
        {
          label: t.period,
          // The period is picked to the time of day, so it is shown with the time.
          value: `${readableDate(invoice.from_date, true)} - ${readableDate(invoice.to_date, true)}`,
        },
      ]
    : []),
  ...(invoice.internal_reference
    ? [{ label: t.internalReference, value: invoice.internal_reference }]
    : []),
  ...(invoice.customer_reference
    ? [{ label: t.customerReference, value: invoice.customer_reference }]
    : []),
];

// Fuel carries no VAT, so the total is all that is owed; received / balance only once paid.
export const fuelInvoiceTotals = (invoice: FuelVoucherInvoice): StandardInvoiceTotal[] => {
  const format = invoiceCurrencyFormatter(invoice.currency?.code);
  return [
    { label: t.total, value: format(invoice.total) },
    ...(invoice.paid_amount
      ? [
          { label: t.received, value: format(invoice.paid_amount) },
          { label: t.balanceDue, value: format(invoice.unpaid_amount) },
        ]
      : []),
  ];
};

// ---- Port of FuelVoucherInvoiceSummaryPDF.jsx ---------------------------------------------

export type FuelInvoiceLineGroup = {
  key: string;
  product: string;
  unit?: string | null;
  price: number;
  quantity: number;
  amount: number;
  vouchers: number;
};

// Lines of the same product sold at the same price collapse into one: quantities and amounts
// add up, and `vouchers` counts how many fuel vouchers went into it.
export const groupLines = (lines: FuelVoucherLine[]) => {
  const groups = new Map<string, FuelInvoiceLineGroup>();
  lines.forEach((line) => {
    const key = `${line.product_id ?? line.product}|${line.price}`;
    const group = groups.get(key) ?? {
      key,
      product: line.product,
      unit: line.unit,
      price: line.price,
      quantity: 0,
      amount: 0,
      vouchers: 0,
    };
    group.quantity += line.quantity;
    group.amount += line.amount;
    group.vouchers += 1;
    groups.set(key, group);
  });
  return Array.from(groups.values()).sort(
    (a, b) => a.product.localeCompare(b.product) || a.price - b.price
  );
};

const shared = (invoice: FuelVoucherInvoice, organization: Organization) => ({
  organization,
  title: invoice.invoice_no,
  number: invoice.invoice_no,
  stakeholder: invoice.stakeholder,
  details: fuelInvoiceDetails(invoice),
  totals: fuelInvoiceTotals(invoice),
  receipts: invoice.receipts ?? [],
  narration: invoice.narration,
  terms: invoice.terms_and_instructions,
  preparedBy: invoice.creator?.name,
});

// The Summary version of a batch Fuel Voucher invoice, on the shared invoice layout (same look
// as the Proforma / Customer Invoice PDFs).
function fuelVoucherInvoiceSummaryHtml(invoice: FuelVoucherInvoice, organization: Organization) {
  return standardInvoiceHtml<FuelInvoiceLineGroup>({
    ...shared(invoice, organization),
    columns: [
      {
        label: t.product,
        flex: 3,
        get: (row) => [
          row.product,
          `${row.vouchers} ${row.vouchers === 1 ? t.voucher : t.vouchers}`,
        ],
      },
      { label: t.unit, flex: 0.5, get: (row) => row.unit ?? '' },
      {
        label: t.quantity,
        flex: 1,
        align: 'right',
        get: (row) => row.quantity.toLocaleString('en-US', { maximumFractionDigits: 2 }),
      },
      { label: t.unitPrice, flex: 1, align: 'right', get: (row) => invoiceMoney(row.price) },
      { label: t.amount, flex: 1, align: 'right', get: (row) => invoiceMoney(row.amount) },
    ],
    rows: groupLines(invoice.lines ?? []),
  });
}

// ---- Port of FuelVoucherInvoicePDF.jsx ----------------------------------------------------

// Fuel carries no VAT and the EFD receipt is issued at the pump, so neither appears here. The
// Summary version groups lines of the same product and price and prints portrait; the Detailed
// version lists every voucher, so it needs the width (landscape).
export function fuelVoucherInvoiceHtml(
  invoice: FuelVoucherInvoice,
  organization: Organization,
  summarize = false
) {
  if (summarize) return fuelVoucherInvoiceSummaryHtml(invoice, organization);

  return standardInvoiceHtml<FuelVoucherLine>({
    ...shared(invoice, organization),
    orientation: 'landscape',
    columns: [
      { label: t.date, flex: 1, get: (row) => readableDate(row.date, false) },
      { label: t.voucherNo, flex: 1.2, get: (row) => row.voucherNo },
      { label: t.station, flex: 1.4, get: (row) => row.station ?? '' },
      { label: t.product, flex: 1.4, get: (row) => row.product },
      {
        label: t.referenceAndNarration,
        flex: 2.2,
        // Reference first, then the narration beneath it.
        get: (row) => [row.reference, row.narration].filter((text): text is string => !!text),
      },
      {
        label: t.quantity,
        flex: 1,
        align: 'right',
        get: (row) => `${row.quantity?.toLocaleString('en-US')}${row.unit ? ` ${row.unit}` : ''}`,
      },
      { label: t.unitPrice, flex: 1.2, align: 'right', get: (row) => invoiceMoney(row.price) },
      { label: t.amount, flex: 1.4, align: 'right', get: (row) => invoiceMoney(row.amount) },
    ],
    rows: invoice.lines ?? [],
  });
}
