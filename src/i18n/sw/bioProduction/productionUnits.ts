import type en from '../../en/bioProduction/productionUnits';

// Swahili for dictionary.bioProduction.productionUnits; typed against the English file.
const productionUnits: typeof en = {
  // ---- Copied from web dictionary.bioProduction.productionUnits
  // (src/dictionaries/sw/bioProduction/bioProduction.json). ----
  environment: {
    open: 'Hali',
    title: 'Hali ya {name}',
    period: 'Kipindi',
    days: 'Siku {count} zilizopita',
    none: 'Bado hakuna vipimo vya kitengo hiki.',
    noReadings: 'Hakuna vipimo',
    limits: 'Angalia {watch} · Hatari {critical}',
    outOfRangeHint: 'Vipimo {count} kati ya {total} vilikuwa nje ya kiwango cha kuangalia',
  },
  buttons: {
    addSpecies: 'Ongeza aina',
    removeSpecies: 'Ondoa',
  },
  pageTitle: 'Vitengo vya Uzalishaji',
  new: 'Kitengo Kipya cha Uzalishaji',
  newTitle: 'Kitengo Kipya cha Uzalishaji',
  editTitle: 'Hariri: {name}',
  labels: {
    group: 'Kundi',
    suitability: 'Inafaa kwa',
    species: 'Aina',
    suitableStages: 'Hatua',
    allStages: 'Hatua zote',
    farm: 'Shamba',
    name: 'Jina',
    type: 'Aina',
    capacity: 'Uwezo',
    capacityUnit: 'Kipimo cha uwezo',
    status: 'Hali',
    maxBatches: 'Makundi ya juu',
    occupancy: 'Matumizi',
  },
  placeholders: {
    name: 'mfano: Bwawa 1',
  },
  types: {
    pond: 'Bwawa',
    cage: 'Kizimba',
    tank: 'Tangi',
    house: 'Banda',
    pen: 'Zizi',
  },
  messages: {
    deleteContent: 'Una uhakika unataka kufuta kitengo hiki cha uzalishaji?',
  },
  validation: {
    farmRequired: 'Chagua shamba',
    nameRequired: 'Jina linahitajika',
    typeRequired: 'Chagua aina',
    capacityInvalid: 'Uwezo lazima uwe sifuri au zaidi',
    maxBatchesInvalid: 'Weka namba nzima ya 1 au zaidi',
  },
  searchPlaceholder: 'Tafuta kwa jina la kitengo',
  help: {
    suitability:
      'Aina (na hatua zake) ambazo kitengo hiki kimeandaliwa kwazo. Kundi linaweza kuwekwa au kuhamishiwa hapa likilingana tu. Acha wazi kuruhusu aina na hatua yoyote.',
    maxBatches:
      'Makundi mangapi yanaweza kuwa kwenye kitengo hiki kwa wakati mmoja: 1 kwa kizimba, tangi au banda; zaidi kwa bwawa la pamoja.',
  },
  bulk: {
    open: 'Ongeza vitengo kadhaa kwa mara moja',
    title: 'Ongeza Vitengo Kadhaa vya Uzalishaji',
    labels: {
      prefix: 'Jina linaanza na',
      from: 'Kutoka namba',
      to: 'Hadi namba',
    },
    placeholders: {
      prefix: 'mfano: 3G1C',
    },
    preview: 'Hii inaunda vitengo {count}: {first} hadi {last}.',
    submit: 'Unda {count}',
    validation: {
      prefixRequired: 'Weka jinsi majina yanavyoanza',
      numberInvalid: 'Weka namba nzima, sifuri au zaidi',
      toBeforeFrom: 'Namba ya mwisho isiwe chini ya ya kwanza',
    },
  },
  move: {
    selected: 'Vitengo {count} vimechaguliwa',
    toGroup: 'Hamishia kwenye kundi',
    apply: 'Hamisha',
    remove: 'Toa kwenye kundi',
    clear: 'Futa uchaguzi',
  },
  occupancy: {
    free: 'Wazi',
    holds: '{held} kati ya {max}',
  },
};

export default productionUnits;
