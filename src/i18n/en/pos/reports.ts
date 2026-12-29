// Extra POS strings (reports) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.pos; add only what is missing there.
// Keep keys aligned with src/i18n/sw/pos/reports.ts.
const reports = {
  // Web shared/Information/UnsubscribedAccess.tsx and UnauthorizedAccess.tsx (hardcoded English).
  access: {
    unsubscribed: 'Your organization has not subscribed to {modules}',
    unauthorized: 'You do not have permission to access the requested page!',
    goToDashboard: 'Go to Dashboard',
    // The module name the POS reports page passes to UnsubscribedAccess.
    posModule: 'Point of Sale (POS)',
  },
  // Mobile only: web logs these failures to the console.
  common: {
    loadFailed: 'Could not load the report',
    exportFailed: 'Could not export the Excel file',
  },
  // Web dictionary reports/accountsReports.json (cashierReport + the common keys it uses),
  // which the mobile dictionary does not have yet.
  cashierReport: {
    title: 'Cashier Report',
    periodRange: '{from} to {to}',
    openingBalance: 'Opening Balance',
    incomingTotal: 'Incoming Total',
    outgoingTotal: 'Outgoing Total',
    closingBalance: 'Closing Balance',
    incomingTransactions: 'Incoming Transactions',
    outgoingTransactions: 'Outgoing Transactions',
    date: 'Date',
    reference: 'Reference',
    description: 'Description',
    amount: 'Amount',
    ledgerRequired: 'Ledger is required',
    atLeastOneLedger: 'At least one ledger is required',
    ledgers: 'Ledger(s)',
    costCenterLabel: 'Cost Center(s) (leave empty for all)',
    detailed: 'Detailed',
    from: 'From (MM/DD/YYYY)',
    to: 'To (MM/DD/YYYY)',
    fromDateRequired: 'From date is required',
    toDateRequired: 'To date is required',
    filter: 'Filter',
    close: 'Close',
    total: 'Total',
    printedBy: 'Printed By',
    printedOn: 'Printed On',
  },
  // Web SalesPerformance.tsx hardcoded strings.
  salesPerformance: {
    includeFuelVouchers: 'Include fuel vouchers',
    fuelVoucherNoteOne: 'incl. {count} fuel voucher ({amount})',
    fuelVoucherNoteOther: 'incl. {count} fuel vouchers ({amount})',
    fuelVoucherReportNote:
      'Fuel vouchers are included in Transactions and Amount Ordered. Collections against fuel vouchers are not tracked, so Amount Collected does not include them.',
  },
  // Web TopProductsReport.tsx (all hardcoded English).
  topProducts: {
    title: 'Top Products Report',
    from: 'From',
    to: 'To',
    top: 'Top',
    products: 'Products',
    categories: 'Categories',
    brands: 'Brands',
    orderBy: 'Order By',
    orderProfit: 'Profit',
    orderSales: 'Sales',
    orderQuantity: 'Quantity',
    orderCogs: 'CoGS',
    orderMargin: 'Margin',
    order: 'Order',
    desc: 'Desc',
    asc: 'Asc',
    limit: 'Limit',
    salesPersonAll: 'Sales Person (all)',
    generate: 'Generate',
    close: 'Close',
    noData: 'No product data was found',
    setFilters: 'Set the filters and press Generate.',
    quantity: 'Quantity',
    revenue: 'Revenue',
    cogs: 'CoGS',
    profit: 'Profit',
    margin: 'Margin',
  },
  // Web DebtorsDailyBalances.tsx (all hardcoded English).
  debtorsDailyBalances: {
    title: 'Debtors Daily Balances',
    // {currency} is " (TZS)" when the base currency is known, otherwise empty.
    caption:
      'Customers with sales from your outlets, and what they owed at the end of each day{currency}. Change is the latest day less the oldest day shown.',
    asAt: 'As at',
    days: 'Days',
    searchCustomer: 'Search customer',
    salesOnly:
      'Sales only (exclude payments to customers, journal vouchers and other non-sales postings)',
    generate: 'Generate',
    close: 'Close',
    noCustomers: 'No customers with sales from your outlets owe anything in this period',
    customer: 'Customer',
    latest: 'Latest',
    previousDay: 'Previous day',
    change: 'Change',
    totalOwed: 'Total owed',
    allCustomersSuffix: ' (all customers)',
    customersInCredit: 'Customers in credit (overpaid / prepaid)',
    netTotal: 'Net total',
    total: 'Total',
    generateFailed: 'Failed to generate the report',
    exportFailed: 'Failed to export the report',
  },
  // Web ProductSalesReportDialog.tsx GROUP_BY_OPTIONS labels (hardcoded English).
  productSalesReport: {
    groupByOptions: {
      price: 'Price',
      counter: 'Counter',
      client: 'Client',
      sales_person: 'Sales Person',
      category: 'Category',
      brand: 'Brand',
    },
  },
};

export default reports;
