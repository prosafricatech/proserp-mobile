import type en from '../../en/accountsExtra/ledgers';

// Swahili for src/i18n/en/accountsExtra/ledgers.ts. Keys must match the English file.
const ledgers: typeof en = {
  clear: 'Futa',

  statement: {
    title: 'Taarifa ya {name}',
    defaultTitle: 'Taarifa ya Leja',
    totalCredits: 'Jumla ya Mikopo (Credit)',
    totalDebits: 'Jumla ya Madeni (Debit)',
    date: 'Tarehe',
    reference: 'Rejea',
    description: 'Maelezo',
    correspondingLedger: 'Leja Husika',
    debitBase: 'Debit (TSh)',
    creditBase: 'Credit (TSh)',
    debitForeign: 'Debit ({code})',
    creditForeign: 'Credit ({code})',
    balance: 'Salio',
    balanceForeign: 'Salio ({code})',
    total: 'JUMLA',
    cancelled: 'Imeghairiwa',
    reversal: 'Urejesho',
    loadFailed: 'Taarifa haikuweza kupakiwa',
    exportFailed: 'Faili halikuweza kutengenezwa',
  },

  list: {
    balance: 'Salio',
    balanceForeign: 'Salio ({code})',
  },
  actions: {
    edit: 'Hariri',
    statement: 'Taarifa',
    fundTransfer: 'Hamisha Fedha',
    delete: 'Futa',
    confirmDeleteTitle: 'Thibitisha Leja',
    confirmDeleteMessage: 'Una uhakika unataka kufuta Leja hii?',
  },

  form: {
    currencyLocked: 'Sarafu imefungwa — leja hii tayari ina miamala',
  },

  groups: {
    treeLabel: 'Mti wa Makundi ya Leja',
    expandAll: 'Fungua yote',
    collapseAll: 'Kunja yote',
    edit: 'Hariri {name}',
    delete: 'Futa {name}',
    deleteTitle: 'Futa Kundi la Leja {name}?',
    deleteMessage:
      'Ukithibitisha, {name} itafutwa pamoja na makundi yake madogo na leja zake zote ambazo hazihusiani na muamala wowote.',
    confirmDelete: 'Thibitisha Kufuta',
  },

  userLedgers: {
    user: 'Mtumiaji',
    linkTitle: 'Unganisha Mtumiaji',
    aboutToLink: 'Unakaribia kumuunganisha {user} na {ledger}.',
    link: 'Unganisha',
    linkFailed: 'Imeshindikana kumuunganisha mtumiaji',
    selectUserAndLedger: 'Tafadhali chagua mtumiaji na leja',
    confirmUnlinkTitle: 'Thibitisha Kutenganisha',
    thisUser: 'mtumiaji huyu',
    thisLedger: 'leja hii',
    unlink: 'Tenganisha',
    unlinkFailed: 'Imeshindikana kumtenganisha mtumiaji',
  },
};

export default ledgers;
