// Journal vouchers and recurring transactions: strings mobile needs that web hardcodes or lacks
// (read as dictionary.accountsExtra.journalsRecurring). Keep keys aligned with src/i18n/sw/accountsExtra/journalsRecurring.ts.
const journalsRecurring = {
  // RecurringTag (web hardcodes the chip label; the tooltip is dictionary.tooltips.postedAutomaticallyByARecurringSchedule).
  recurringTag: {
    label: 'Recurring',
    tooltip:
      'Posted automatically by a recurring schedule. Manage it under Recurring Transactions.',
  },

  // RecurringTransactions page gates (web UnsubscribedAccess / UnauthorizedAccess). Web passes the
  // module name hardcoded: <UnsubscribedAccess modules={'Accounts & Finance'} />.
  access: {
    unsubscribed: 'Your organization has not subscribed to {modules}',
    unauthorized: 'You do not have permission to access the requested page!',
    goToDashboard: 'Go to Dashboard',
    accountsModule: 'Accounts & Finance',
  },

  // RecurringScheduleFields and the recurring dialogs: mobile-only picker labels.
  schedule: {
    pickTime: 'Pick a time',
  },

  // JournalFormDialogContent and JournalItemForm (web hardcodes these).
  journalForm: {
    // Web CurrencySelector's default label.
    currency: 'Currency',
    debitCurrencyMismatch:
      'Debit ledger currency ({code}) does not match the selected transaction currency.',
    creditCurrencyMismatch:
      'Credit ledger currency ({code}) does not match the selected transaction currency.',
    // The item rows (web shows the ledgers in columns with tooltips).
    lineNumber: '{n}.',
  },

  // JournalItemAction (web hardcodes the menu, the confirm dialogs and the cancel dialog).
  journalActions: {
    view: 'View',
    attach: 'Attach',
    duplicate: 'Duplicate',
    edit: 'Edit',
    delete: 'Delete',
    cancel: 'Cancel',
    reverseCancellation: 'Reverse Cancellation',
    repeat: 'Repeat',
    deleteTitle: 'Confirm Delete?',
    deleteContent: 'If you say yes, this Journal will be deleted',
    reverseTitle: 'Reverse Cancellation?',
    reverseContent:
      'If you say yes, the reversing entry will be removed and this journal voucher will take effect again.',
    cancelTitle: 'Cancel {voucherNo}',
    reason: 'Reason for cancellation',
    cancellationDate: 'Cancellation Date (MM/DD/YYYY)',
    close: 'Close',
    confirmCancel: 'Cancel Journal Voucher',
  },

  // JournalOnScreen (web hardcodes the document labels; the PDF keeps them in English like web).
  journalDocument: {
    title: 'JOURNAL VOUCHER',
    reference: 'Ref: {reference}',
    cancelledOn: 'CANCELLED on {date}',
    reason: 'Reason: {reason}',
    journalDate: 'Journal Date:',
    costCenter: 'Cost Center:',
    transactionCurrency: 'Transaction Currency:',
    exchangeRate: 'Exchange Rate:',
    exchangeRateValue: '1 {currency} = {rate} {base}',
    serialNumber: 'S/N',
    description: 'Description',
    creditAccount: 'Credit Account',
    debitAccount: 'Debit Account',
    amount: 'Amount ({currency})',
    total: 'TOTAL',
    narration: 'Narration',
    postedBy: 'Posted By',
  },
};

export default journalsRecurring;
