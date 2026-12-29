import type en from '../../en/fuelStations/shiftDocument';

// Swahili for dictionary.fuelStations.shiftDocument; typed against the English file.
const shiftDocument: typeof en = {
  // ---- Mobile: web hardcodes these in English (shifts/SalesShifts' From / To pickers,
  // SalesShiftsItemAction's delete dialog and error snackbar). `deleted` is shown when the server
  // answers no message. ----
  list: {
    from: 'Kuanzia',
    to: 'Hadi',
    confirmDelete: 'Una uhakika unataka kufuta Zamu hii?',
    deleted: 'Zamu imefutwa',
    deleteFailed: 'Imeshindikana kufuta zamu',
    // SalesShiftsListItem shows the status as the server sends it; unknown ones still are.
    statuses: {
      closed: 'imefungwa',
      pending: 'inasubiri',
    },
  },

  // ---- Mobile: web hardcodes these in English (SalesShiftsItemAction's View dialog,
  // SalesShiftPDF, SalesShiftOnScreen, CashierListSummaryPDF / OnScreen and the salesShifts Excel
  // exporter). ----
  detailed: 'Kwa Kina',
  title: 'Zamu ya Mauzo ya Mafuta',
  recordedBy: 'Imerekodiwa Na:',
  updatedBy: 'Imesasishwa Na:',
  notAvailable: 'Haipo',
  productFallback: 'Bidhaa {id}',
  pumpFallback: 'Pampu {id}',
  tankFallback: 'Tanki {id}',
  ledgerFallback: 'Leja {id}',
  transactionFallback: 'Muamala {number}',
  internalExpense: 'Gharama ya Ndani',

  // The summary (Detailed off).
  cashiersSummary: 'Muhtasari wa Watunza Fedha',
  name: 'Jina',
  pumpDetails: 'Taarifa za Pampu',
  fuel: 'Mafuta',
  amount: 'Thamani',
  subTotal: 'Jumla Ndogo',
  tankAdjustments: 'Marekebisho ya Tanki',
  adjustmentsSubTotal: 'Jumla Ndogo (+/-)',
  totalCaps: 'JUMLA',
  cashDistributions: 'Mgawanyo wa Fedha Taslimu',
  description: 'Maelezo',
  count: 'Idadi',
  fuelVouchers: 'Vocha za Mafuta',
  total: 'Jumla',
  cashCollection: 'Makusanyo ya Fedha Taslimu',
  expected: 'Inayotarajiwa',
  collected: 'Iliyokusanywa',
  overShort: 'Ziada/Pungufu',
  mainLedger: 'Leja Kuu',
  grandTotal: 'Jumla Kuu',
  cashPayments: 'Malipo ya Fedha Taslimu',
  totalExpectedAmount: 'Jumla ya Kiasi Kinachotarajiwa',
  totalCollectedAmount: 'Jumla ya Kiasi Kilichokusanywa',
  shortOver: 'Pungufu/Ziada',
  totalCashPaymentsReceived: 'Jumla ya Malipo ya Fedha Taslimu Yaliyopokelewa',
  grandTotalCaps: 'JUMLA KUU',

  // The per-cashier breakdown (Detailed on).
  pumpReadingsOf: '{name} - Usomaji wa Pampu',
  pump: 'Pampu',
  product: 'Bidhaa',
  opening: 'Kufungua',
  closing: 'Kufunga',
  difference: 'Tofauti',
  price: 'Bei',
  totalAmount: 'Jumla ya Thamani',
  fuelVouchersOf: '{name} - Vocha za Mafuta',
  voucherNo: 'Na. ya Vocha',
  client: 'Mteja',
  narration: 'Maelezo ya Muamala',
  quantity: 'Kiasi',
  totalFuelVouchers: 'Jumla ya Vocha za Mafuta',
  cashDistributionOf: '{name} - Mgawanyo wa Fedha Taslimu',
  account: 'Akaunti',
  totalDistributed: 'Jumla Iliyogawanywa',
  cashCollected: 'Fedha Taslimu Zilizokusanywa',
  tankAdjustmentsOf: '{name} - Marekebisho ya Tanki',
  tank: 'Tanki',
  operator: 'Kitendaji',
  paymentsReceived: 'Malipo Yaliyopokelewa',
  payFrom: 'Imelipwa Kutoka (Credit)',
  payTo: 'Imelipwa Kwa (Debit)',
  totalPayments: 'Jumla ya Malipo',
  cashCollectionSummary: 'Muhtasari wa Makusanyo ya Fedha Taslimu',
  totalExpected: 'Jumla Inayotarajiwa',
  totalCollected: 'Jumla Iliyokusanywa',
  totalCashPayments: 'Jumla ya Malipo ya Fedha Taslimu',
  grandTotalWithPayments: 'Jumla Kuu (Jumla Iliyokusanywa + Jumla ya Malipo ya Fedha Taslimu)',

  // The dipping table (both views).
  dippingRecords: 'Rekodi za Upimaji wa Tanki',
  purchase: 'Manunuzi',
  tankDifference: 'Tofauti ya Tanki',
  actualSold: 'Kilichouzwa Halisi',
  posNeg: 'Chanya/Hasi',

  // Only in the Excel file.
  excel: {
    sheetName: 'Zamu za Mauzo',
    shiftName: 'Jina la Zamu',
    recordedBy: 'Imerekodiwa Na',
  },
};

export default shiftDocument;
