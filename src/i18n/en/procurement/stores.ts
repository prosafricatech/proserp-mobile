// Extra procurement strings (stores) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.procurement; add only what is missing there.
// Keep keys aligned with src/i18n/sw/procurement/stores.ts.
const stores = {
  // Web UnsubscribedAccess / UnauthorizedAccess.
  access: {
    unsubscribed: 'Your organization has not subscribed to {modules}',
    unauthorized: 'You do not have permission to access the requested page!',
    goToDashboard: 'Go to Dashboard',
  },
  form: {
    // Web StoreSelector default label (StoreForm parent store field).
    parentStore: 'Store',
    // Accessibility label of the clear button on single selects (web Autocomplete clear icon).
    clearSelection: 'Clear selection',
  },
  profile: {
    // Web StoreProfileContent tab labels.
    tabs: {
      stock: 'Stock',
      grns: 'GRNs',
      transfers: 'Transfers',
      consumptions: 'Consumptions',
      adjustments: 'Adjustments',
      reports: 'Reports',
    },
    // Web StoreProfileSidebar / SubStoreTreeItemLabel.
    expandAll: 'Expand all',
    collapseAll: 'Collapse all',
    expandStore: 'Expand {name}',
    collapseStore: 'Collapse {name}',
    deleteSubStoreTitle: 'Confirm Delete {name}?',
    deleteSubStoreContent:
      'If you say yes, this store will be deleted provided it is not related to any transaction',
  },
  stock: {
    // Web StockListItemAction menu.
    movement: 'Movement',
    convertToAsset: 'Convert to Asset',
  },
  lowStock: {
    title: 'Low Stock Thresholds',
    // Web CostCenterSelector default label.
    costCenter: 'Cost Center',
    delete: 'Delete',
    deleteTitle: 'Confirm Low Stock Alert',
    deleteContent: 'Are you sure you want to delete this Low Stock Alert?',
  },
  reports: {
    excel: 'Excel',
    pdf: 'PDF',
    store: 'Store',
    product: 'Product',
    productRequired: 'Product is required',
    // Mobile: web only logs a failed export to the console.
    exportFailed: 'Could not export the report',
  },
  // Web ItemMovement / ItemMovementOnScreen.
  itemMovement: {
    title: '{name} Movement',
    onScreenTitle: '{name} MOVEMENT',
    currency: 'Currency: {code}',
    date: 'DATE',
    reference: 'REFERENCE',
    details: 'DETAILS',
    inward: 'INWARD',
    outward: 'OUTWARD',
    balance: 'BALANCE',
    qnty: 'QNTY',
    rate: 'RATE',
    amount: 'AMOUNT',
    avgCost: 'Avg Cost',
    qntyIn: 'QNTY In',
    qntyOut: 'QNTY Out',
    balanceShort: 'Balance',
    total: 'TOTAL',
  },
  // Web StockReport / StockReportOnScreen.
  stockReport: {
    asAt: 'As at (MM/DD/YYYY HH:MM)',
    includeZeroStock: 'Include zero stock',
    sortBy: 'Sort By',
    sortDirection: 'Sort Direction',
    sortFields: {
      item_name: 'Item Name',
      brand: 'Brand',
      model: 'Model',
      specifications: 'Specifications',
      sku: 'SKU',
    },
    directions: {
      asc: 'Ascending',
      desc: 'Descending',
    },
    detailsHeading: 'Preview PDF or Download Excel to view more details',
    detailsBody:
      'The detailed view is only available in PDF and Excel format. Please click the PDF tab or Excel button above to download the complete report.',
    onScreenTitle: 'STOCK REPORT',
    totalStockValue: 'Total Stock Value',
    stockItems: 'STOCK ITEMS',
    sn: 'S/N',
    productName: 'Product Name',
    unit: 'Unit',
    balance: 'Balance',
    unitCost: 'Unit Cost',
    amount: 'Amount',
    noData: 'No stock data available',
  },
};

export default stores;
