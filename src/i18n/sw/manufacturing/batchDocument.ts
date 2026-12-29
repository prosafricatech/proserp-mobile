import type en from '../../en/manufacturing/batchDocument';

// Swahili for dictionary.manufacturing.batchDocument; typed against the English file.
const batchDocument: typeof en = {
  // ---- Mobile: web hardcodes these in English (batches/ProductionBatchesActionTail's menu). ----
  actionTail: {
    useBom: 'Tumia BOM',
    manualInput: 'Ingiza Mwenyewe',
  },

  // ---- Mobile: web hardcodes these in English (batches/ProductionBatchesItemAction's Delete). ----
  itemActions: {
    confirmDelete: 'Una uhakika unataka kufuta Kundi hili la Uzalishaji?',
    deleteFailed: 'Imeshindwa kufuta kundi la uzalishaji',
    // Mobile only: shown when the server answers without a message.
    deleted: 'Kundi la uzalishaji limefutwa',
  },

  // ---- Mobile: the list item's status chip. Web shows the status the server sends; the known
  // ones are translated, any other shows as sent. ----
  statuses: {
    closed: 'limefungwa',
    suspended: 'limesitishwa',
  },

  // ---- Mobile: web hardcodes these in English (batches/preview/BatchOnScreen). ----
  onScreen: {
    title: 'RIPOTI YA UZALISHAJI WA KUNDI',
    totalInputCost: 'Jumla ya Gharama za Pembejeo',
    byProductsValue: 'Thamani ya Bidhaa Tanzu',
    netProductionCost: 'Gharama Halisi ya Uzalishaji',
    totalOutputs: 'Idadi ya Matokeo',
    outputs: 'MATOKEO',
    byProducts: 'BIDHAA TANZU',
    inventoryConsumptions: 'MATUMIZI YA BIDHAA',
    otherExpenses: 'GHARAMA NYINGINE',
    totalOutputValue: 'Jumla ya Thamani ya Matokeo',
    totalByProductsValue: 'Jumla ya Thamani ya Bidhaa Tanzu',
    totalOtherExpenses: 'Jumla ya Gharama Nyingine',
    valuePercent: 'Thamani %',
    expenseName: 'Jina la Gharama',
    notAvailable: 'Haipo',
  },

  // ---- Mobile: web hardcodes these in English (batches/preview/BatchPDF). ----
  pdf: {
    title: 'Kundi la Uzalishaji',
    period: 'Kipindi: {start} - {end}',
    periodInProgress: 'Kipindi: {start} (Linaendelea)',
    outputs: 'Matokeo',
    byProducts: 'Bidhaa Tanzu',
    inventoryConsumptions: 'Matumizi ya Bidhaa',
    otherExpenses: 'Gharama Nyingine',
    valuePercent: 'Thamani%',
    averageCost: 'Wastani wa Gharama',
    ledger: 'Leja',
    total: 'Jumla',
    createdBy: 'Imeandaliwa na',
  },

  // ---- Mobile: column and field labels both documents use (hardcoded English on web). ----
  labels: {
    serialNo: 'Na.',
    rowNo: '#',
    product: 'Bidhaa',
    store: 'Stoo',
    quantity: 'Kiasi',
    unitCost: 'Gharama kwa Kipimo',
    amount: 'Kiasi cha Fedha',
    marketValue: 'Thamani ya Soko',
    rate: 'Kiwango',
    remarks: 'Maoni',
    description: 'Maelezo',
    date: 'Tarehe',
    consumptionNo: 'Namba ya Matumizi',
  },
};

export default batchDocument;
