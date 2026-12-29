// Manufacturing strings: the production batch list and the batch document
// (web ProductionBatchesActionTail, ProductionBatchesItemAction, BatchOnScreen and BatchPDF, all
// hardcoded English).
// Read as dictionary.manufacturing.batchDocument. Owner: M1 (production batch list, item actions and batch document).
// The list's View / Edit / Delete, Actions and the row tooltips come from dictionary.tooltips.
// Keep keys aligned with src/i18n/sw/manufacturing/batchDocument.ts.
const batchDocument = {
  // ---- Mobile: web hardcodes these in English (batches/ProductionBatchesActionTail's menu). ----
  actionTail: {
    useBom: 'Use BOM',
    manualInput: 'Manual Input',
  },

  // ---- Mobile: web hardcodes these in English (batches/ProductionBatchesItemAction's Delete). ----
  itemActions: {
    confirmDelete: 'Are you sure you want to delete this Production batch?',
    deleteFailed: 'Failed to delete batch',
    // Mobile only: shown when the server answers without a message.
    deleted: 'Production batch deleted',
  },

  // ---- Mobile: the list item's status chip. Web shows the status the server sends; the known
  // ones are translated, any other shows as sent. ----
  statuses: {
    closed: 'closed',
    suspended: 'suspended',
  },

  // ---- Mobile: web hardcodes these in English (batches/preview/BatchOnScreen). ----
  onScreen: {
    title: 'BATCH PRODUCTION REPORT',
    totalInputCost: 'Total Input Cost',
    byProductsValue: 'By-Products Value',
    netProductionCost: 'Net Production Cost',
    totalOutputs: 'Total Outputs',
    outputs: 'OUTPUTS',
    byProducts: 'BY-PRODUCTS',
    inventoryConsumptions: 'INVENTORY CONSUMPTIONS',
    otherExpenses: 'OTHER EXPENSES',
    totalOutputValue: 'Total Output Value',
    totalByProductsValue: 'Total By-Products Value',
    totalOtherExpenses: 'Total Other Expenses',
    valuePercent: 'Value %',
    expenseName: 'Expense Name',
    notAvailable: 'N/A',
  },

  // ---- Mobile: web hardcodes these in English (batches/preview/BatchPDF). ----
  pdf: {
    title: 'Production Batch',
    period: 'Period: {start} - {end}',
    periodInProgress: 'Period: {start} (On Progress)',
    outputs: 'Outputs',
    byProducts: 'By Products',
    inventoryConsumptions: 'Inventory Consumptions',
    otherExpenses: 'Other Expenses',
    valuePercent: 'Value%',
    averageCost: 'Average Cost',
    ledger: 'Ledger',
    total: 'Total',
    createdBy: 'Created By',
  },

  // ---- Mobile: column and field labels both documents use (hardcoded English on web). ----
  labels: {
    serialNo: 'S/N',
    rowNo: '#',
    product: 'Product',
    store: 'Store',
    quantity: 'Quantity',
    unitCost: 'Unit Cost',
    amount: 'Amount',
    marketValue: 'Market Value',
    rate: 'Rate',
    remarks: 'Remarks',
    description: 'Description',
    date: 'Date',
    consumptionNo: 'Consumption No',
  },
};

export default batchDocument;
