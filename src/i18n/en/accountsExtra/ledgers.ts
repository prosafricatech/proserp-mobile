// Ledger strings mobile needs that web hardcodes or lacks (read as dictionary.accountsExtra.ledgers).
// Keep keys aligned with src/i18n/sw/accountsExtra/ledgers.ts.
const ledgers = {
  // The clear button of QuickAddLedger's cost center picker (web's MUI Autocomplete clear icon).
  clear: 'Clear',

  // LedgerStatementDialogContent / LedgerStatementOnScreen (hardcoded English on web).
  statement: {
    title: '{name} statement',
    defaultTitle: 'Ledger Statement',
    totalCredits: 'Total Credits',
    totalDebits: 'Total Debits',
    date: 'Date',
    reference: 'Reference',
    description: 'Description',
    correspondingLedger: 'Corresponding Ledger',
    // WEB-QUIRK: web labels the base-currency columns "(TSh)" whatever the organization's currency.
    debitBase: 'Debit (TSh)',
    creditBase: 'Credit (TSh)',
    debitForeign: 'Debit ({code})',
    creditForeign: 'Credit ({code})',
    balance: 'Balance',
    balanceForeign: 'Balance ({code})',
    total: 'TOTAL',
    cancelled: 'Cancelled',
    reversal: 'Reversal',
    loadFailed: 'The statement could not be loaded',
    exportFailed: 'The file could not be created',
  },

  // LedgerListItem / LedgerListItemAction.
  list: {
    balance: 'Balance',
    balanceForeign: 'Balance ({code})',
  },
  actions: {
    edit: 'Edit',
    statement: 'Statement',
    fundTransfer: 'Fund Transfer',
    delete: 'Delete',
    confirmDeleteTitle: 'Confirm Ledger',
    confirmDeleteMessage: 'Are you sure you want to delete this Ledger ?',
  },

  // LedgerForm.
  form: {
    currencyLocked: 'Currency locked — this ledger already has transactions',
  },

  // LedgerGroupTree / TreeItemLabel.
  groups: {
    treeLabel: 'Ledger Group Tree',
    expandAll: 'Expand all',
    collapseAll: 'Collapse all',
    edit: 'Edit {name}',
    delete: 'Delete {name}',
    deleteTitle: 'Delete {name} Ledger Group?',
    deleteMessage:
      'Confirming this will delete {name} with all of its sub-groups and ledgers if they are not associated with any transactions.',
    confirmDelete: 'Confirm Delete',
  },

  // UserLedgerLinksList / UserLedgerLinksActionTail / UserLedgerUnlinkRowAction.
  userLedgers: {
    user: 'User',
    linkTitle: 'Link User',
    aboutToLink: 'You are about to link {user} to {ledger}.',
    link: 'Link',
    linkFailed: 'Failed to link user',
    selectUserAndLedger: 'Please select user and ledger',
    confirmUnlinkTitle: 'Confirm Unlink',
    thisUser: 'this user',
    thisLedger: 'this ledger',
    unlink: 'Unlink',
    unlinkFailed: 'Failed to unlink user',
  },
};

export default ledgers;
