// Transactions core, payments and the shared pickers: strings mobile needs that web hardcodes or lacks
// (read as dictionary.accountsExtra.transactions). Keep keys aligned with src/i18n/sw/accountsExtra/transactions.ts.
const transactions = {
  // Web TransactionsTypeSelector (labels hardcoded in English on web).
  types: {
    label: 'Type',
    payments: 'Payments',
    receipts: 'Receipts',
    journal_vouchers: 'Journal Vouchers',
    transfers: 'Transfers',
    debit: 'Debit Notes',
    credit: 'Credit Notes',
  },

  // Web TransactionsList heading: the type with underscores as spaces, capitalised.
  titles: {
    payments: 'Payments',
    receipts: 'Receipts',
    journal_vouchers: 'Journal Vouchers',
    transfers: 'Transfers',
    debit: 'Debit',
    credit: 'Credit',
  },

  // Web TransactionsList toolbar and TransactionListItem.
  list: {
    costCenters: 'Cost Centers',
    from: 'From',
    to: 'To',
    clearDate: 'Clear date',
    cancelled: 'Cancelled',
    moreCostCenters: '+{count}',
  },

  // Web shared/pickers (BillPicker, InvoicePicker, PurchaseOrderPicker).
  pickers: {
    supplier: 'Supplier',
    customer: 'Customer',
    cappedBy: 'capped by {orderNo}',
    clear: 'Clear selection',
  },

  // Web PaymentFormDialogContent: CurrencySelector's default label, and the message mobile shows
  // instead of web's disabled "Create Schedule" button while the schedule is incomplete.
  paymentForm: {
    currency: 'Currency',
  },

  // Web PaymentItemAction (menu, confirm dialogs and the cancel dialog are hardcoded on web).
  paymentActions: {
    view: 'View',
    attach: 'Attach',
    duplicate: 'Duplicate',
    edit: 'Edit',
    delete: 'Delete',
    cancel: 'Cancel',
    reverseCancellation: 'Reverse Cancellation',
    repeat: 'Repeat',
    yes: 'Yes',
    deleteTitle: 'Confirm Delete?',
    deleteContent: 'If you say yes, this payment will be deleted',
    reverseTitle: 'Reverse Cancellation?',
    reverseContent:
      'If you say yes, the reversing entry will be removed and this payment will take effect again.',
    cancelTitle: 'Cancel {voucherNo}',
    reason: 'Reason for cancellation',
    cancellationDate: 'Cancellation Date (MM/DD/YYYY)',
    close: 'Close',
    confirmCancel: 'Cancel Payment',
  },

  // Web PaymentOnScreenPreview, PaymentPreviewDialog and PayrollPaymentLinesSwitch.
  paymentPreview: {
    title: 'PAYMENT VOUCHER',
    reference: 'Reference: {reference}',
    cancelledOn: 'CANCELLED on {date}',
    reason: 'Reason: {reason}',
    transactionDate: 'Transaction Date',
    fromCredit: 'From (Credit)',
    costCenter: 'Cost Center',
    costCenters: 'Cost Centers',
    requisitionNo: 'Requisition No.',
    createdBy: 'Created By',
    narration: 'Narration',
    accountPaid: 'Account Paid (Debit)',
    description: 'Description',
    amount: 'Amount ({currency})',
    purchaseOrder: 'P.O',
    bill: 'Bill',
    totalPayment: 'TOTAL PAYMENT',
    employeeLines: 'Employee-wise lines',
    netSalaryOne: 'Net salary payment - {count} employee',
    netSalaryMany: 'Net salary payment - {count} employees',
    noPermission: 'You do not have permission to view payment details.',
    loadFailed: 'Failed to load this payment.',
    close: 'Close',
    pdf: 'PDF',
  },
};

export default transactions;
