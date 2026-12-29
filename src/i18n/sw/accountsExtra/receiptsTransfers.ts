import type en from '../../en/accountsExtra/receiptsTransfers';

// Swahili for dictionary.accountsExtra.receiptsTransfers; typed against the English file.
const receiptsTransfers: typeof en = {
  // ReceiptFormDialogContent and TransferFormDialogContent.
  form: {
    currency: 'Sarafu',
    total: 'Jumla',
  },

  // ReceiptItemAction and TransferItemAction.
  actions: {
    view: 'Tazama',
    attach: 'Ambatisha',
    edit: 'Hariri',
    delete: 'Futa',
    cancel: 'Ghairi',
    reverseCancellation: 'Tengua Kughairi',
    repeat: 'Rudia',
    yes: 'Ndiyo',
    deleteTitle: 'Thibitisha Kufuta?',
    reverseTitle: 'Tengua Kughairi?',
    cancelTitle: 'Ghairi {voucherNo}',
    reason: 'Sababu ya kughairi',
    cancellationDate: 'Tarehe ya Kughairi (MM/DD/YYYY)',
    close: 'Funga',
  },

  receipt: {
    deleteContent: 'Ukisema ndiyo, risiti hii itafutwa',
    reverseContent:
      'Ukisema ndiyo, ingizo la kurejesha litaondolewa na risiti hii itaanza kutumika tena.',
    confirmCancel: 'Ghairi Risiti',
    attachmentName: 'Hati ya Risiti',
    loadFailed: 'Imeshindikana kupakia risiti hii.',
  },

  transfer: {
    deleteContent: 'Ukisema ndiyo, uhamisho huu utafutwa',
    reverseContent:
      'Ukisema ndiyo, ingizo la kurejesha litaondolewa na uhamisho huu utaanza kutumika tena.',
    confirmCancel: 'Ghairi Uhamisho',
    attachmentName: 'Uhamisho wa Fedha',
    loadFailed: 'Imeshindikana kupakia uhamisho huu.',
  },

  // ReceiptPreviewDialog.
  preview: {
    noPermission: 'Huna ruhusa ya kuona maelezo ya risiti.',
  },

  // ReceiptOnScreen and TransferOnScreen.
  document: {
    receiptTitle: 'HATI YA RISITI',
    transferTitle: 'HATI YA UHAMISHO',
    reference: 'Rejea: {reference}',
    cancelledOn: 'IMEGHAIRIWA tarehe {date}',
    reason: 'Sababu: {reason}',
    transactionDate: 'Tarehe ya Muamala',
    receivingAccount: 'Akaunti ya Kupokelea (Debit)',
    fromCredit: 'Kutoka (Credit)',
    toDebit: 'Kwenda (Debit)',
    transactionCurrency: 'Sarafu ya Muamala',
    exchangeRate: 'Kiwango cha Ubadilishaji',
    costCenter: 'Kituo cha Gharama',
    costCenters: 'Vituo vya Gharama',
    serialNumber: 'Na.',
    description: 'Maelezo',
    amount: 'Kiasi ({currency})',
    totalReceipt: 'JUMLA YA RISITI',
    total: 'JUMLA',
    narration: 'Maelezo ya Muamala',
    postedBy: 'Imepostiwa Na',
  },
};

export default receiptsTransfers;
