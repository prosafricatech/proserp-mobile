// The budget form and its item tabs (read as dictionary.accountsExtra.budgetForm). Keep keys
// aligned with src/i18n/sw/accountsExtra/budgetForm.ts.
const budgetForm = {
  // Web dictionary.forms.projects.budgets.
  form: {
    errors: {
      nameRequired: 'Budget name is required',
      startDateRequired: 'Start Date is required',
      endDateRequired: 'End Date is required',
      endAfterStart: 'End date must be after start date',
      costCenterRequired: 'Cost Center is required',
    },
    titles: {
      duplicate: 'Duplicate {name} Budget',
      edit: 'Edit {name} Budget',
      newProject: 'New Project Budget',
      new: 'New Budget',
    },
    dialogs: {
      restoreTitle: 'Restore Previous Subcontract Tasks?',
      restoreText:
        'You have previous Subcontract Tasks for this cost center. Would you like to restore them or start with a blank list?',
      lossTitle: 'Subcontract Tasks Will Be Lost',
      lossText:
        'Changing the cost center will clear all current Subcontract Tasks. Do you want to continue?',
      unsavedTitle: 'Unsaved Expense Item',
      unsavedText:
        'You have unsaved changes in Expense Items form. Do you want to add the item first, or submit without adding it?',
    },
    buttons: {
      startNew: 'Start New',
      restorePrevious: 'Restore Previous',
      cancel: 'Cancel',
      continue: 'Continue',
      submit: 'Submit',
      submitWithoutAdd: 'Submit Without Add',
      addAndSubmit: 'Add & Submit',
    },
    labels: {
      budgetName: 'Budget Name',
      startDate: 'Start Date',
      endDate: 'End Date',
      costCenter: 'Cost Center',
      remarks: 'Remarks',
      optionalFilters: 'Optional Filters',
      filtersHint: 'Use these filters to narrow down listed items. Leave blank to show all.',
      showFilters: 'Show Filters',
      filterBoundTo: 'Filter by Bound To (Optional)',
      all: 'All',
      task: 'Task',
      filterByTask: 'Filter by Task (Optional)',
      selectBoundTo: 'Select Bound To to enable Task filter',
      filterByExpense: 'Filter by Expense (Optional)',
      filterByProduct: 'Filter by Product (Optional)',
      filterBySubTask: 'Filter by Subcontract Task (Optional)',
      notRequired: 'Not required',
    },
    tabs: {
      expenseItems: 'Expense Items',
      productItems: 'Product Items',
      subcontractTask: 'Subcontract Task',
      summary: 'Summary',
    },
  },

  // Web dictionary.forms.projects.budgetItems.
  items: {
    errors: {
      productRequired: 'Product name is required',
      expenseRequired: 'Expense name is required',
      currencyRequired: 'Currency is required',
      exchangeRateRequired: 'Exchange rate is required',
      rateRequired: 'Rate is required',
      quantityRequired: 'Quantity is required',
      unitRequired: 'Measurement Unit is required',
      wholeUnit: 'This unit is whole-units-only — quantity cannot be a fraction',
      alternativeSameAsMain: 'An alternative product cannot be the same as the Main Product.',
      boundToRequired: 'Bound to is required',
      selectTaskRequired: 'Select Task is required',
    },
    labels: {
      productName: 'Product name',
      expenseName: 'Expense Name',
      boundTo: 'Bound To',
      task: 'Task',
      selectTask: 'Select Task',
      select: 'Select',
      unit: 'Unit',
      quantity: 'Quantity',
      rate: 'Rate',
      exchangeRate: 'Exchange Rate',
      description: 'Description',
      alternativeProducts: 'Alternative Products',
      quickAddLedger: 'Quick Add Ledger',
    },
    buttons: {
      done: 'Done',
      add: 'Add',
    },
  },

  // Web dictionary.projectManagement.budgets.summary (the keys the summary tab shows).
  summary: {
    expenseItems: 'Expense Items',
    productItems: 'Product Items',
    subcontractTasks: 'Subcontract Tasks',
    overallTabsTotal: 'Overall Tabs Total',
    items: 'Items',
    shareOfGrandTotal: 'Share of Grand Total',
    totalAmount: 'Total Amount',
    grandTotal: 'Grand Total',
  },

  // Strings web hardcodes in English, and mobile-only labels.
  mobile: {
    // Web CurrencySelector's default label.
    currency: 'Currency',
    // Under a line's rate when its exchange rate is not 1.
    exchangeRateShort: 'Exch: {rate}',
    // Web wholeUnitQuantityTest (measurement-unit-helpers.js).
    wholeUnitProduct: 'This product is sold in whole units — quantity cannot be a fraction',
    // The clear button of a task picker (web Autocomplete's clear icon).
    clear: 'Clear',
    somethingWentWrong: 'Something went wrong',
  },
};

export default budgetForm;
