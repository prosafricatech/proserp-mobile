// Receipts and fund transfers: strings mobile needs that web hardcodes or lacks
// (read as dictionary.accountsExtra.receiptsTransfers). Keep keys aligned with src/i18n/sw/accountsExtra/receiptsTransfers.ts.
const receiptsTransfers = {
  // ReceiptFormDialogContent and TransferFormDialogContent.
  form: {
    // Web CurrencySelector's default label.
    currency: 'Currency',
    // Read out with the lines' total (web shows the number alone).
    total: 'Total',
  },

  // ReceiptItemAction and TransferItemAction (web hardcodes these in English).
  actions: {
    view: 'View',
    attach: 'Attach',
    edit: 'Edit',
    delete: 'Delete',
    cancel: 'Cancel',
    reverseCancellation: 'Reverse Cancellation',
    repeat: 'Repeat',
    yes: 'Yes',
    deleteTitle: 'Confirm Delete?',
    reverseTitle: 'Reverse Cancellation?',
    cancelTitle: 'Cancel {voucherNo}',
    reason: 'Reason for cancellation',
    cancellationDate: 'Cancellation Date (MM/DD/YYYY)',
    close: 'Close',
  },

  receipt: {
    deleteContent: 'If you say yes, this receipt will be deleted',
    reverseContent:
      'If you say yes, the reversing entry will be removed and this receipt will take effect again.',
    confirmCancel: 'Cancel Receipt',
    // AttachmentForm attachment_name.
    attachmentName: 'Receipt Voucher',
    loadFailed: 'Failed to load this receipt.',
  },

  transfer: {
    deleteContent: 'If you say yes, this transfer will be deleted',
    reverseContent:
      'If you say yes, the reversing entry will be removed and this transfer will take effect again.',
    confirmCancel: 'Cancel Transfer',
    attachmentName: 'Fund Transfer',
    loadFailed: 'Failed to load this transfer.',
  },

  // ReceiptPreviewDialog.
  preview: {
    noPermission: 'You do not have permission to view receipt details.',
  },

  // ReceiptOnScreen and TransferOnScreen.
  document: {
    receiptTitle: 'RECEIPT VOUCHER',
    transferTitle: 'TRANSFER VOUCHER',
    reference: 'Reference: {reference}',
    cancelledOn: 'CANCELLED on {date}',
    reason: 'Reason: {reason}',
    transactionDate: 'Transaction Date',
    receivingAccount: 'Receiving Account (Debit)',
    fromCredit: 'From (Credit)',
    toDebit: 'To (Debit)',
    transactionCurrency: 'Transaction Currency',
    exchangeRate: 'Exchange Rate',
    costCenter: 'Cost Center',
    costCenters: 'Cost Centers',
    serialNumber: 'S/N',
    description: 'Description',
    amount: 'Amount ({currency})',
    totalReceipt: 'TOTAL RECEIPT',
    total: 'TOTAL',
    narration: 'Narration',
    postedBy: 'Posted By',
  },
};

export default receiptsTransfers;
