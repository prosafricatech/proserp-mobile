import type en from '../../en/manufacturing/boms';

// Swahili for dictionary.manufacturing.boms; typed against the English file.
const boms: typeof en = {
  // ---- Copied from web dictionary.forms.boms
  // (src/dictionaries/sw/forms/productionAndFuel.json). ----
  titles: {
    edit: 'Hariri Orodha ya Malighafi (BOM)',
    new: 'Orodha Mpya ya Malighafi (BOM)',
    quickOutput: 'Usajili wa Haraka wa Bidhaa ya Matokeo',
    quickInput: 'Usajili wa Haraka wa Bidhaa ya Pembejeo',
    alternativeInputProducts: 'Bidhaa Mbadala za Pembejeo',
    quickAlternative: 'Usajili wa Haraka wa Bidhaa Mbadala ya Pembejeo',
  },
  labels: {
    outputProduct: 'Bidhaa ya Matokeo',
    inputProduct: 'Bidhaa ya Pembejeo',
    alternativeInputProduct: 'Bidhaa Mbadala ya Pembejeo',
    quantity: 'Kiasi',
    unit: 'Kipimo',
  },
  buttons: {
    cancel: 'Ghairi',
    submit: 'Wasilisha',
    add: 'Ongeza',
    done: 'Imekamilika',
    addAndSubmit: 'Ongeza na Wasilisha',
    submitWithoutAdd: 'Wasilisha bila kuongeza',
  },
  dialogs: {
    unsavedChanges: 'Mabadiliko Hayajahifadhiwa',
    lastItemNotAdded: 'Kipengee cha mwisho hakijaongezwa kwenye orodha',
  },
  validation: {
    productRequired: 'Bidhaa inahitajika',
    quantityRequired: 'Kiasi kinahitajika',
    quantityPositive: 'Kiasi lazima kiwe nambari chanya',
    quantityPositiveShort: 'Kiasi lazima kiwe chanya',
    quantityNumber: 'Kiasi lazima kiwe nambari',
    atLeastOneInput: 'Lazima uongeze angalau kipengee kimoja cha Pembejeo',
    inputProductRequired: 'Bidhaa ya Pembejeo inahitajika',
    materialRequired: 'Malighafi inahitajika',
    wholeUnit: 'Bidhaa hii huuzwa kwa vipimo kamili — kiasi hakiwezi kuwa sehemu',
  },

  // ---- Mobile: web hardcodes these in English. ----
  list: {
    title: 'Orodha za Malighafi (BOM)',
  },
  actions: {
    confirmDeleteTitle: 'Thibitisha Kufuta',
    confirmDelete: 'Una uhakika unataka kufuta Orodha hii ya Malighafi?',
    deleteFailed: 'Orodha ya Malighafi haikuweza kufutwa',
  },
  document: {
    title: 'ORODHA YA MALIGHAFI',
    pdfTitle: 'Orodha ya Malighafi',
    outputProduct: 'Bidhaa ya Matokeo',
    outputQuantity: 'Kiasi cha Matokeo',
    totalInputItems: 'Jumla ya Vipengee vya Pembejeo',
    inputMaterials: 'MALIGHAFI ZA PEMBEJEO',
    serialNo: 'Na.',
    inputProduct: 'Bidhaa ya Pembejeo',
    quantityRequired: 'Kiasi Kinachohitajika',
    alternativeOptions: 'Chaguo Mbadala',
    noInputMaterials: 'Hakuna malighafi za pembejeo zilizowekwa',
    totalAlternativeOptions: 'Jumla ya Chaguo Mbadala',
    createdBy: 'Imeandaliwa na',
    description: 'Maelezo',
    inputProducts: 'Bidhaa za Pembejeo',
    alternativeInputProducts: 'Bidhaa Mbadala za Pembejeo',
    quantity: 'Kiasi',
  },
};

export default boms;
