// Extra POS strings (invoices) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.pos; add only what is missing there.
// Keep keys aligned with src/i18n/sw/pos/invoices.ts.
const invoices = {
  common: {
    yes: 'Yes',
    close: 'Close',
    pdf: 'PDF',
    somethingWentWrong: 'Something went wrong',
    // Mobile: the picker entry that clears an optional product (web's Autocomplete "x").
    none: 'None',
    noOptions: 'No options',
  },
  // SalesListItemTabs (create button), SaleInvoices and SaleInvoiceItemAction
  invoices: {
    create: 'Invoice {saleNo}',
    view: 'View Invoice {invoiceNo}',
    adjustment: 'Adjustment For {invoiceNo}',
    edit: 'Edit {invoiceNo}',
    delete: 'Delete {invoiceNo}',
    empty: 'No Invoices found',
    documentTitle: 'Invoice {invoiceNo}',
    deleteTitle: 'Delete Confirmation',
    deleteMessage: 'Are you sure you want to Delete this Invoice?',
    // SaleInvoiceItems
    noItems: 'No Items found to Invoice, Please Select Delivery Note(s)',
  },
  // SaleAdjustments, SaleAdjustmentAction and SaleInvoiceAdjustmentItemAction
  adjustments: {
    view: 'View Adjustment {voucherNo}',
    edit: 'Edit {adjustmentNo}',
    delete: 'Delete {adjustmentNo}',
    empty: 'No Sale Adjustments found',
    documentTitle: 'Adjustment {voucherNo}',
    deleteTitle: 'Delete Confirmation',
    deleteMessage: 'Are you sure you want to Delete this Adjustment?',
    deleteFailed: 'Error deleting adjustment',
    confirmDeleteTitle: 'Confirm Delete?',
    confirmDeleteMessage: 'If you say yes, this Adjustment will be deleted',
    selectLine: 'Select line {index}',
  },
  // AdjustmentOnScreen
  adjustmentDocument: {
    debitNote: 'DEBIT NOTE',
    creditNote: 'CREDIT NOTE',
    costCenter: 'Cost Center',
    costCenters: 'Cost Centers',
    product: 'Product',
    unit: 'Unit',
    quantity: 'Quantity',
    rate: 'Rate',
    vat: 'VAT',
    amount: 'Amount',
    exempt: 'Exempt',
    noItems: 'No items found',
    subtotal: 'Subtotal',
    total: 'Total',
    grandTotal: 'Grand Total',
    narration: 'Narration',
    postedBy: 'Posted By',
  },
};

export default invoices;
