// Fuel Stations strings: the sales shift list and the sales shift document
// (web SalesShiftOnScreen, SalesShiftPDF and CashierListSummary*, all hardcoded English).
// Read as dictionary.fuelStations.shiftDocument. Owner: F2 (sales shift list, document and Excel).
// The form's labels (Sales Outlet Shift, Shift Start, Shift End) are read from `shifts`.
// Keep keys aligned with src/i18n/sw/fuelStations/shiftDocument.ts.
const shiftDocument = {
  // ---- Mobile: web hardcodes these in English (shifts/SalesShifts' From / To pickers,
  // SalesShiftsItemAction's delete dialog and error snackbar). `deleted` is shown when the server
  // answers no message. ----
  list: {
    from: 'From',
    to: 'To',
    confirmDelete: 'Are you sure you want to delete this Shift?',
    deleted: 'Shift deleted',
    deleteFailed: 'Failed to delete the shift',
    // SalesShiftsListItem shows the status as the server sends it; unknown ones still are.
    statuses: {
      closed: 'closed',
      pending: 'pending',
    },
  },

  // ---- Mobile: web hardcodes these in English (SalesShiftsItemAction's View dialog,
  // SalesShiftPDF, SalesShiftOnScreen, CashierListSummaryPDF / OnScreen and the salesShifts Excel
  // exporter). ----
  detailed: 'Detailed',
  title: 'Fuel Sales Shift',
  recordedBy: 'Recorded By:',
  updatedBy: 'Updated By:',
  notAvailable: 'N/A',
  productFallback: 'Product {id}',
  pumpFallback: 'Pump {id}',
  tankFallback: 'Tank {id}',
  ledgerFallback: 'Ledger {id}',
  transactionFallback: 'Transaction {number}',
  internalExpense: 'Internal Expense',

  // The summary (Detailed off).
  cashiersSummary: 'Cashiers Summary',
  name: 'Name',
  pumpDetails: 'Pump Details',
  fuel: 'Fuel',
  amount: 'Amount',
  subTotal: 'Sub-total',
  tankAdjustments: 'Tank Adjustments',
  adjustmentsSubTotal: 'Sub-total (+/-)',
  totalCaps: 'TOTAL',
  cashDistributions: 'Cash Distributions',
  description: 'Description',
  count: 'Count',
  fuelVouchers: 'Fuel Vouchers',
  total: 'Total',
  cashCollection: 'Cash Collection',
  expected: 'Expected',
  collected: 'Collected',
  overShort: 'Over/Short',
  mainLedger: 'Main Ledger',
  grandTotal: 'Grand Total',
  cashPayments: 'Cash Payments',
  totalExpectedAmount: 'Total Expected Amount',
  totalCollectedAmount: 'Total Collected Amount',
  shortOver: 'Short/Over',
  totalCashPaymentsReceived: 'Total Cash Payments Received',
  grandTotalCaps: 'GRAND TOTAL',

  // The per-cashier breakdown (Detailed on).
  pumpReadingsOf: '{name} - Pump Readings',
  pump: 'Pump',
  product: 'Product',
  opening: 'Opening',
  closing: 'Closing',
  difference: 'Difference',
  price: 'Price',
  totalAmount: 'Total Amount',
  fuelVouchersOf: '{name} - Fuel Vouchers',
  voucherNo: 'Voucher No',
  client: 'Client',
  narration: 'Narration',
  quantity: 'Quantity',
  totalFuelVouchers: 'Total Fuel Vouchers',
  cashDistributionOf: '{name} - Cash Distribution',
  account: 'Account',
  totalDistributed: 'Total Distributed',
  cashCollected: 'Cash Collected',
  tankAdjustmentsOf: '{name} - Tank Adjustments',
  tank: 'Tank',
  operator: 'Operator',
  paymentsReceived: 'Payments Received',
  payFrom: 'Pay From (Credit)',
  payTo: 'Pay To (Debit)',
  totalPayments: 'Total Payments',
  cashCollectionSummary: 'Cash Collection Summary',
  totalExpected: 'Total Expected',
  totalCollected: 'Total Collected',
  totalCashPayments: 'Total Cash Payments',
  grandTotalWithPayments: 'Grand Total (Total Collected + Total Cash Payments)',

  // The dipping table (both views).
  dippingRecords: 'Dipping Records',
  purchase: 'Purchase',
  tankDifference: 'Tank Difference',
  actualSold: 'Actual Sold',
  posNeg: 'Pos/Neg',

  // Only in the Excel file.
  excel: {
    sheetName: 'Sales Shifts',
    shiftName: 'Shift Name',
    recordedBy: 'Recorded By',
  },
};

export default shiftDocument;
