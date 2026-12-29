import type en from '../../en/accountsExtra/journalsRecurring';

// Swahili for dictionary.accountsExtra.journalsRecurring; typed against the English file.
const journalsRecurring: typeof en = {
  // RecurringTag (web hardcodes the chip label; the tooltip is dictionary.tooltips.postedAutomaticallyByARecurringSchedule).
  recurringTag: {
    label: 'Inajirudia',
    tooltip:
      'Imepelekwa kiotomatiki na ratiba ya kujirudia. Isimamie chini ya Miamala ya Kujirudia.',
  },

  // RecurringTransactions page gates (web UnsubscribedAccess / UnauthorizedAccess).
  access: {
    unsubscribed: 'Shirika lako halijajisajili kwenye {modules}',
    unauthorized: 'Huna ruhusa ya kufungua ukurasa ulioombwa!',
    goToDashboard: 'Nenda kwenye Dashibodi',
    accountsModule: 'Akaunti na Fedha',
  },

  // RecurringScheduleFields and the recurring dialogs: mobile-only picker labels.
  schedule: {
    pickTime: 'Chagua muda',
  },

  // JournalFormDialogContent and JournalItemForm.
  journalForm: {
    currency: 'Sarafu',
    debitCurrencyMismatch:
      'Sarafu ya leja ya debiti ({code}) hailingani na sarafu iliyochaguliwa ya muamala.',
    creditCurrencyMismatch:
      'Sarafu ya leja ya krediti ({code}) hailingani na sarafu iliyochaguliwa ya muamala.',
    lineNumber: '{n}.',
  },

  // JournalItemAction.
  journalActions: {
    view: 'Tazama',
    attach: 'Ambatisha',
    duplicate: 'Rudufu',
    edit: 'Hariri',
    delete: 'Futa',
    cancel: 'Ghairi',
    reverseCancellation: 'Tengua Kughairi',
    repeat: 'Rudia',
    deleteTitle: 'Thibitisha Kufuta?',
    deleteContent: 'Ukisema ndiyo, Jarida hili litafutwa',
    reverseTitle: 'Tengua Kughairi?',
    reverseContent:
      'Ukisema ndiyo, ingizo la kurejesha litaondolewa na hati hii ya jarida itaanza kutumika tena.',
    cancelTitle: 'Ghairi {voucherNo}',
    reason: 'Sababu ya kughairi',
    cancellationDate: 'Tarehe ya Kughairi (MM/DD/YYYY)',
    close: 'Funga',
    confirmCancel: 'Ghairi Hati ya Jarida',
  },

  // JournalOnScreen.
  journalDocument: {
    title: 'HATI YA JARIDA',
    reference: 'Rejea: {reference}',
    cancelledOn: 'IMEGHAIRIWA tarehe {date}',
    reason: 'Sababu: {reason}',
    journalDate: 'Tarehe ya Jarida:',
    costCenter: 'Kituo cha Gharama:',
    transactionCurrency: 'Sarafu ya Muamala:',
    exchangeRate: 'Kiwango cha Ubadilishaji:',
    exchangeRateValue: '1 {currency} = {rate} {base}',
    serialNumber: 'Na.',
    description: 'Maelezo',
    creditAccount: 'Akaunti ya Krediti',
    debitAccount: 'Akaunti ya Debiti',
    amount: 'Kiasi ({currency})',
    total: 'JUMLA',
    narration: 'Maelezo ya Muamala',
    postedBy: 'Imepostiwa Na',
  },
};

export default journalsRecurring;
