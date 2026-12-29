// Extra procurement strings (consumptionsReports) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.procurement; add only what is missing there.
// Keep keys aligned with src/i18n/sw/procurement/consumptionsReports.ts.
const consumptionsReports = {
  common: {
    clear: 'Clear',
  },
  consumptions: {
    title: 'Inventory Consumptions',
    from: 'From',
    to: 'To',
    store: 'Store',
    costCenter: 'Cost Center',
    productionBatch: 'Production Batch',
    unit: 'Unit',
    unsavedChanges: 'Unsaved Changes',
    wholeUnits: 'This product is sold in whole units — quantity cannot be a fraction',
    deleteTitle: 'Confirm Inventory Consumption',
    deleteMessage: 'Are you sure you want to delete this Inventory Consumption?',
    deleted: 'Inventory consumption deleted',
    saved: 'Inventory consumption saved',
    loadFailed: 'Could not load the inventory consumption',
    somethingWentWrong: 'Something went wrong',
    close: 'Close',
    attachmentName: 'Inventory Consumption',
    document: {
      title: 'INVENTORY CONSUMPTION',
      reference: 'Reference: {reference}',
      consumptionDate: 'Consumption Date',
      costCenter: 'Cost Center',
      product: 'Product',
      expenseLedger: 'Expense Ledger',
      quantity: 'Quantity',
      noItems: 'No consumption items found',
    },
  },
  reports: {
    selectProduct: 'Select Product',
    exportFailed: 'Could not export the report',
    loadFailed: 'Could not load the report',
  },
};

export default consumptionsReports;
