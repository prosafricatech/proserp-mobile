import type en from '../../en/accountsExtra/transactions';

// Swahili for dictionary.accountsExtra.transactions; typed against the English file.
const transactions: typeof en = {
  types: {
    label: 'Aina',
    payments: 'Malipo',
    receipts: 'Risiti',
    journal_vouchers: 'Hati za Jarida',
    transfers: 'Uhamisho wa Fedha',
    debit: 'Hati za Debiti',
    credit: 'Hati za Krediti',
  },

  titles: {
    payments: 'Malipo',
    receipts: 'Risiti',
    journal_vouchers: 'Hati za Jarida',
    transfers: 'Uhamisho wa Fedha',
    debit: 'Debiti',
    credit: 'Krediti',
  },

  list: {
    costCenters: 'Vituo vya Gharama',
    from: 'Kuanzia',
    to: 'Hadi',
    clearDate: 'Futa tarehe',
    cancelled: 'Imeghairiwa',
    moreCostCenters: '+{count}',
  },

  pickers: {
    supplier: 'Msambazaji',
    customer: 'Mteja',
    cappedBy: 'kikomo kwa {orderNo}',
    clear: 'Ondoa chaguo',
  },

  paymentForm: {
    currency: 'Sarafu',
  },

  paymentActions: {
    view: 'Tazama',
    attach: 'Ambatisha',
    duplicate: 'Nakili',
    edit: 'Hariri',
    delete: 'Futa',
    cancel: 'Ghairi',
    reverseCancellation: 'Tengua Kughairi',
    repeat: 'Rudia',
    yes: 'Ndiyo',
    deleteTitle: 'Thibitisha Kufuta?',
    deleteContent: 'Ukisema ndiyo, malipo haya yatafutwa',
    reverseTitle: 'Tengua Kughairi?',
    reverseContent:
      'Ukisema ndiyo, ingizo la kugeuza litaondolewa na malipo haya yataanza kutumika tena.',
    cancelTitle: 'Ghairi {voucherNo}',
    reason: 'Sababu ya kughairi',
    cancellationDate: 'Tarehe ya Kughairi (MM/DD/YYYY)',
    close: 'Funga',
    confirmCancel: 'Ghairi Malipo',
  },

  paymentPreview: {
    title: 'HATI YA MALIPO',
    reference: 'Rejea: {reference}',
    cancelledOn: 'IMEGHAIRIWA tarehe {date}',
    reason: 'Sababu: {reason}',
    transactionDate: 'Tarehe ya Muamala',
    fromCredit: 'Kutoka (Credit)',
    costCenter: 'Kituo cha Gharama',
    costCenters: 'Vituo vya Gharama',
    requisitionNo: 'Namba ya Ombi',
    createdBy: 'Imeandaliwa na',
    narration: 'Maelezo ya Muamala',
    accountPaid: 'Akaunti Iliyolipwa (Debit)',
    description: 'Maelezo',
    amount: 'Kiasi ({currency})',
    purchaseOrder: 'LPO',
    bill: 'Ankara ya Ununuzi',
    totalPayment: 'JUMLA YA MALIPO',
    employeeLines: 'Mistari kwa kila mfanyakazi',
    netSalaryOne: 'Malipo ya mshahara halisi - mfanyakazi {count}',
    netSalaryMany: 'Malipo ya mshahara halisi - wafanyakazi {count}',
    noPermission: 'Huna ruhusa ya kuona taarifa za malipo.',
    loadFailed: 'Imeshindwa kupakia malipo haya.',
    close: 'Funga',
    pdf: 'PDF',
  },
};

export default transactions;
