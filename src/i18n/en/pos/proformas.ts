// Extra POS strings (proformas) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.pos; add only what is missing there.
// Keep keys aligned with src/i18n/sw/pos/proformas.ts.
const proformas = {
  // ProformaInvoices page heading and ProformaInvoicesList toolbar / empty state.
  list: {
    title: 'Proforma Invoices',
    selectOutlet: 'Please select an outlet',
    from: 'From',
    to: 'To',
  },
  // ProformaListItem status chip.
  status: {
    valid: 'valid',
    expired: 'expired',
    notApplicable: 'N/A',
  },
  // ProformaItemAction menu (View / Attachments / Edit / Delete reuse dictionary.tooltips).
  actions: {
    sale: 'Sale',
  },
  deleteDialog: {
    title: 'Confirm Proforma',
    message: 'Are you sure you want to delete this Proforma?',
  },
  form: {
    // Web CurrencySelector's default label.
    currency: 'Currency',
    // Web shows the unit picker inside the quantity field; mobile gives it a label.
    unit: 'Unit',
  },
  saleForm: {
    // Web's client Autocomplete has a clear button.
    clearClient: 'Clear client',
  },
  // ProformaOnScreen (the PDF keeps web's English labels).
  document: {
    title: 'PROFORMA INVOICE',
    proformaDate: 'Proforma Date',
    reference: 'Reference',
    validUntil: 'Valid Until',
    serialNo: 'S/N',
    productService: 'Product/Service',
    unit: 'Unit',
    quantity: 'Quantity',
    price: 'Price',
    priceExclusive: 'Price (Excl.)',
    vat: 'VAT',
    amount: 'Amount',
    amountInclusive: 'Amount (Incl.)',
    subtotal: 'Subtotal',
    vatRate: 'VAT ({rate}%)',
    grandTotal: 'Grand Total',
    total: 'Total',
    remarks: 'Remarks',
  },
  // Shown when the backend answers without a message (web shows its message).
  messages: {
    saved: 'Proforma saved',
    deleted: 'Proforma deleted',
    saleCreated: 'Sale saved',
  },
};

export default proformas;
