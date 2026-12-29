import type en from '../../en/procurement/consumptionsReports';

// Swahili for src/i18n/en/procurement/consumptionsReports.ts. Keys must match the English file.
const consumptionsReports: typeof en = {
  common: {
    clear: 'Futa',
  },
  consumptions: {
    title: 'Matumizi ya Bidhaa',
    from: 'Kuanzia',
    to: 'Hadi',
    store: 'Stoo',
    costCenter: 'Kituo cha Gharama',
    productionBatch: 'Kundi la Uzalishaji',
    unit: 'Kipimo',
    unsavedChanges: 'Mabadiliko Hayajahifadhiwa',
    wholeUnits: 'Bidhaa hii huuzwa kwa vipimo kamili — kiasi hakiwezi kuwa na desimali',
    deleteTitle: 'Thibitisha Matumizi ya Bidhaa',
    deleteMessage: 'Una uhakika unataka kufuta Matumizi haya ya Bidhaa?',
    deleted: 'Matumizi ya bidhaa yamefutwa',
    saved: 'Matumizi ya bidhaa yamehifadhiwa',
    loadFailed: 'Imeshindikana kupakia matumizi ya bidhaa',
    somethingWentWrong: 'Hitilafu imetokea',
    close: 'Funga',
    attachmentName: 'Matumizi ya Bidhaa',
    document: {
      title: 'MATUMIZI YA BIDHAA',
      reference: 'Kumbukumbu: {reference}',
      consumptionDate: 'Tarehe ya Matumizi',
      costCenter: 'Kituo cha Gharama',
      product: 'Bidhaa',
      expenseLedger: 'Leja ya Matumizi',
      quantity: 'Kiasi',
      noItems: 'Hakuna bidhaa za matumizi zilizopatikana',
    },
  },
  reports: {
    selectProduct: 'Chagua Bidhaa',
    exportFailed: 'Imeshindikana kuhamisha ripoti',
    loadFailed: 'Imeshindikana kupakia ripoti',
  },
};

export default consumptionsReports;
