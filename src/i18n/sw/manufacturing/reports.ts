import type en from '../../en/manufacturing/reports';

// Swahili for dictionary.manufacturing.reports; typed against the English file.
const reports: typeof en = {
  // ---- Copied from web dictionary.reports.productionReports
  // (src/dictionaries/sw/reports/operationsReports.json). ----
  title: 'Ripoti za Uzalishaji',
  from: 'Kuanzia',
  to: 'Hadi',
  workCenter: 'Kituo cha Kazi',
  costCenter: 'Kituo cha Gharama',
  finishedProduct: 'Bidhaa Iliyokamilika',
  generateReport: 'Tengeneza Ripoti',
  outputReport: 'Ripoti ya Matokeo',
  costReport: 'Ripoti ya Gharama',
  datesRequired: 'Tarehe za Kuanzia na Hadi zinahitajika.',
  outputLoadFailed: 'Imeshindwa kupakia ripoti ya matokeo.',
  costLoadFailed: 'Imeshindwa kupakia ripoti ya gharama.',
  loadingOutputReport: 'Inapakia ripoti ya matokeo...',
  loadingCostReport: 'Inapakia ripoti ya gharama...',
  productOutputReport: 'Ripoti ya Matokeo ya Bidhaa',
  productionOutputReport: 'Ripoti ya Matokeo ya Uzalishaji',
  productionCostReport: 'Ripoti ya Gharama za Uzalishaji',
  close: 'Funga',
  totalBatches: 'Jumla ya Makundi ya Uzalishaji',
  totalOutputValue: 'Jumla ya Thamani ya Matokeo',
  byProductValue: 'Thamani ya Bidhaa Tanzu',
  byProductVal: 'Thamani ya Bidhaa Tanzu',
  productSummary: 'Muhtasari wa Bidhaa',
  productsCount: 'bidhaa {count}',
  ledgersCount: 'leja {count}',
  unit: 'Kipimo',
  qtyProduced: 'Kiasi Kilichozalishwa',
  avgUnitCost: 'Wastani wa Gharama kwa Kipimo',
  totalValue: 'Jumla ya Thamani',
  batches: 'Makundi ya Uzalishaji',
  batch: 'Kundi la Uzalishaji',
  startDate: 'Tarehe ya Kuanza',
  endDate: 'Tarehe ya Kuisha',
  outputValue: 'Thamani ya Matokeo',
  qty: 'Kiasi',
  unitCost: 'Gharama kwa Kipimo',
  valuePercent: 'Thamani %',
  outputs: 'Matokeo',
  byProducts: 'Bidhaa Tanzu',
  product: 'Bidhaa',
  marketValuePerUnit: 'Thamani ya Soko / Kipimo',
  totalMarketValue: 'Jumla ya Thamani ya Soko',
  noByProductsForBatch: 'Hakuna bidhaa tanzu zilizorekodiwa kwa kundi hili.',
  materials: 'Malighafi',
  ledgerExpenses: 'Gharama za Leja',
  byProductOffset: 'Punguzo la Bidhaa Tanzu',
  byProductsOffset: 'Punguzo la Bidhaa Tanzu',
  noCostData: 'Hakuna data ya gharama.',
  date: 'Tarehe',
  total: 'Jumla',
  rate: 'Kiwango',
  exchangeRate: 'Kiwango cha Ubadilishaji',
  remarks: 'Maelezo',
  totalQty: 'Jumla ya Kiasi',
  costReduction: 'Punguzo la Gharama',
  noClosedBatches: 'Hakuna makundi ya uzalishaji yaliyofungwa katika kipindi hiki.',
  totalMaterialCost: 'Jumla ya Gharama za Malighafi',
  totalExpenseCost: 'Jumla ya Gharama za Ziada',
  netProductionCost: 'Gharama Halisi ya Uzalishaji',
  costBreakdown: 'Mchanganuo wa Gharama',
  materialConsumptions: 'Matumizi ya Malighafi',
  noMaterialConsumptions: 'Hakuna matumizi ya malighafi yaliyopatikana katika kipindi hiki.',
  noLedgerExpenses: 'Hakuna gharama za leja zilizopatikana katika kipindi hiki.',
  noByProductsOffset: 'Hakuna punguzo la bidhaa tanzu lililopatikana katika kipindi hiki.',
  period: 'Kipindi',
  printedBy: 'Imechapishwa Na',
  printedOn: 'Imechapishwa Tarehe',
  sn: 'Na.',
  ledger: 'Leja',
  currency: 'Sarafu',
  totalAmount: 'Jumla ya Kiasi',
  totalCost: 'Jumla ya Gharama',
  batchesConsumedMaterial: 'Makundi ya uzalishaji yaliyotumia malighafi hii',
  batchesReceivingExpense: 'Makundi ya uzalishaji yanayopokea mgao huu wa gharama',
  batchesProducingByProduct: 'Makundi ya uzalishaji yanayozalisha punguzo hili la bidhaa tanzu',
  batchDetail: 'Maelezo ya Makundi ya Uzalishaji',
  duration: 'Muda',
  pageXofY: 'Ukurasa {page} wa {total}',
  help: {
    materialProduct:
      'Malighafi iliyotumika katika uzalishaji. Panua ili kuona makundi yaliyotumia malighafi hii.',
    materialUnit: 'Kipimo kinachotumika kupima malighafi iliyotumika.',
    materialTotalQty:
      'Jumla ya kiasi cha malighafi hii kilichotumika katika kipindi kilichochaguliwa.',
    materialAvgUnitCost:
      'Wastani wa gharama kwa kipimo cha malighafi hii katika makundi yote yaliyojumuishwa.',
    materialTotalCost:
      'Jumla ya gharama za uzalishaji zilizotokana na malighafi hii katika kipindi kilichochaguliwa.',
    materialBatch: 'Kundi la uzalishaji lililotumia malighafi.',
    materialBatchDate: 'Tarehe ya kufunga kundi inayotumika kwenye ripoti.',
    materialBatchQty: 'Kiasi cha malighafi kilichotumiwa na kundi.',
    materialBatchUnitCost: 'Gharama kwa kipimo cha malighafi iliyotumika kwa kundi.',
    materialBatchTotal: 'Jumla ya gharama za malighafi zilizotozwa kwa kundi.',
    ledgerName:
      'Leja ya gharama iliyogawiwa kwenye uzalishaji. Panua ili kukagua uwekaji wa kila kundi.',
    ledgerCurrency: 'Sarafu inayotumika kwa gharama hii ya leja.',
    ledgerTotal:
      'Jumla ya gharama za leja zilizogawiwa kwenye uzalishaji katika kipindi kilichochaguliwa.',
    ledgerBatch: 'Kundi la uzalishaji linalopokea mgao huu wa gharama.',
    ledgerDate: 'Tarehe ya kufunga kundi inayotumika kwa mgao.',
    ledgerQty: 'Kiasi cha mgao au msingi wa matumizi unaohusiana na gharama.',
    ledgerRate: 'Kiwango cha gharama kinachotumika kabla ya kubadilisha sarafu.',
    ledgerExchangeRate:
      'Kiwango cha ubadilishaji kinachotumika wakati sarafu ya gharama ya leja inatofautiana na sarafu kuu.',
    ledgerBatchTotal: 'Jumla ya gharama zilizogawiwa kwa kundi.',
    ledgerRemarks: 'Maelezo ya ziada yaliyorekodiwa kwenye mgao wa gharama.',
    totalMaterialCost:
      'Jumla ya gharama za malighafi na vifungashio vyote vilivyotumiwa na makundi ya uzalishaji yaliyochaguliwa.',
    totalExpenseCost:
      'Jumla ya gharama za uendeshaji na gharama nyingine za leja zilizogawiwa kwa makundi ya uzalishaji yaliyochaguliwa.',
    byProductOffset:
      'Thamani inayokadiriwa kurejeshwa kutoka kwa bidhaa tanzu, inayotumika kupunguza gharama halisi ya uzalishaji.',
    netProductionCost:
      'Gharama ya mwisho ya uzalishaji baada ya kujumlisha malighafi na gharama za leja, kisha kutoa punguzo la bidhaa tanzu.',
    costBreakdown:
      'Mgawanyo wa kuona wa jumla ya gharama za uzalishaji kati ya malighafi, gharama za leja, na punguzo la bidhaa tanzu.',
    materialConsumptions:
      'Jumla za matumizi ya malighafi zilizokusanywa. Panua sehemu au safu ili kukagua matumizi ya malighafi ya kila kundi.',
    ledgerExpenses:
      'Gharama zisizo za malighafi zilizokusanywa kutoka kwenye leja. Panua sehemu au safu ili kukagua mgao wa gharama wa kila kundi.',
    byProductsOffset:
      'Thamani iliyorejeshwa kutoka kwa matokeo ya pili inayopunguza gharama ya jumla ya uzalishaji.',
    byProductProduct: 'Bidhaa tanzu iliyozalishwa wakati wa uzalishaji.',
    byProductUnit: 'Kipimo kinachotumika kwa kiasi cha bidhaa tanzu.',
    byProductTotalQty:
      'Jumla ya kiasi cha bidhaa tanzu kilichozalishwa katika kipindi kilichochaguliwa.',
    byProductCostReduction:
      'Thamani ya soko iliyorudishwa kupunguza gharama ya uzalishaji kutokana na matokeo ya bidhaa tanzu.',
  },

  // ---- Mobile ----
  about: 'Kuhusu {name}',
};

export default reports;
