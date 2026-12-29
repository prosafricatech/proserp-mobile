import type en from '../../en/bioProduction/speciesTemplates';

// Swahili for dictionary.bioProduction.speciesTemplates; typed against the English file.
const speciesTemplates: typeof en = {
  // ---- Copied from web dictionary.bioProduction.speciesTemplates
  // (src/dictionaries/sw/bioProduction/bioProduction.json). ----
  pageTitle: 'Violezo vya Spishi',
  new: 'Kielelezo Kipya cha Spishi',
  newTitle: 'Kielelezo Kipya cha Spishi',
  editTitle: 'Hariri: {name}',
  labels: {
    products: 'Bidhaa inazotoa',
    name: 'Jina la spishi',
    description: 'Maelezo',
    trackingMode: 'Ufuatiliaji',
    status: 'Hali',
    stages: 'Hatua',
    stageCount: 'Hatua {count}',
    stageName: 'Hatua',
    purpose: 'Madhumuni',
    durationDays: 'Muda (siku)',
    entryWeight: 'Uzito wa kuingia',
    targetWeight: 'Uzito unaolengwa',
    feedProducts: 'Vyakula vinavyotumika katika hatua hii',
    normalMortality: 'Vifo vya kawaida (%)',
    countLabel: 'Wanahesabiwa kama',
    usefulLife: 'Muda wa matumizi (siku)',
    salvageValue: 'Thamani kwa kila mnyama mwishoni',
    weightUnit: 'Kipimo cha uzito',
    depreciation: 'Uchakavu',
    feedingBands: 'Jedwali la kulisha kwa uzito wa {animals}',
    bandFrom: 'Kuanzia uzito',
    bandTo: 'Hadi uzito',
    rateStart: 'Kiwango mwanzoni (% kwa siku)',
    rateEnd: 'Kiwango mwishoni (% kwa siku)',
    activities: 'Shughuli zinazorudiwa',
    activityName: 'Shughuli (mf. Kubadilisha nyavu)',
    everyDays: 'Kila (siku)',
    graceDays: 'Ruhusa (siku)',
    appliesTo: 'Inahusu',
    allUnits: 'Vitengo vyote',
  },
  trackingModes: {
    batch: 'Kwa kundi (idadi na wastani wa uzito)',
    individual: 'Mnyama mmoja mmoja',
  },
  purposes: {
    consumable: 'Ya kuuzwa (inakuzwa kwa mauzo)',
    bearer: 'Ya kuzaliana (mitamba)',
  },
  help: {
    products:
      'Bidhaa ambazo aina hii huweka stoo, kama mayai kwa kuku wa mayai au kuku hai kwa wa nyama. Mavuno na Kusanya mazao hutoa hizi tu. Acha wazi kuruhusu bidhaa yoyote.',
    stages:
      'Orodhesha hatua kwa mpangilio kundi linavyopitia. Vifo vya kawaida ni sehemu ya idadi ya mwanzo wa hatua inayotarajiwa kupotea; hasara zaidi ya hapo hufutwa kama zisizo za kawaida. Iache wazi hadi viwango vithibitishwe.',
    countLabel: 'Wanyama wanaitwaje kwenye skrini, mf. samaki au kuku.',
    depreciation:
      'Uchakavu ni wa mstari ulionyooka katika muda wa matumizi, hadi thamani ya kila mnyama mwishoni. Huongezwa kwenye gharama ya mazao yanayokusanywa, hivyo wanyama hubebwa kwa thamani hiyo takriban wanapouzwa au kuchinjwa.',
    weightUnit:
      "Kipimo ambacho uzito huingizwa na kuonyeshwa kwa spishi hii, kama gramu kwa vifaranga na kilo kwa ng'ombe. Huhifadhiwa kwa gramu, kwa hivyo kubadilisha baadaye hakubadilishi uzito uliorekodiwa.",
    feedingBands:
      'Jedwali la mtaalamu wa chakula: kwa {animals} kutoka uzito mmoja hadi mwingine, chakula na kiwango cha kulisha (% ya uzito wa mwili kwa siku). Kiwango kinashuka kwa mstari ulionyooka kutoka kiwango cha mwanzo kwenye uzito wa chini wa kundi hadi kiwango cha mwisho kwenye uzito wa juu, hivyo kinafuata {animals} wanavyokua. Makadirio ya chakula hutumia jedwali hili kwa kila kiwango na chakula, kwa hiyo hatua huweka tu muda, uzito na vifo. Vyakula vilivyoorodheshwa pamoja hugawana chakula cha siku sawa kwa sawa.',
    activities:
      'Kazi ambayo hatua hii inahitaji mara kwa mara, kama kubadilisha nyavu. Weka mara ngapi ifanyike na siku ngapi za ruhusa. Wafanyakazi huirekodi kupitia Rekodi za Kila Siku, Shughuli, na kundi lililochelewa huonekana chini ya Linahitaji Uangalizi kwenye dashibodi. Acha "Inahusu" wazi kwa vitengo vyote, au chagua aina za vitengo vinavyohitaji.',
  },
  buttons: {
    addStage: 'Ongeza hatua',
    removeStage: 'Ondoa hatua',
    moveUp: 'Juu',
    moveDown: 'Chini',
    addBand: 'Ongeza kiwango cha uzito',
    removeBand: 'Ondoa kiwango',
    addActivity: 'Ongeza shughuli',
    removeActivity: 'Ondoa shughuli',
  },
  messages: {
    deleteContent: 'Una uhakika unataka kufuta kielelezo hiki cha spishi?',
  },
  validation: {
    nameRequired: 'Jina la spishi linahitajika',
    stageNameRequired: 'Jina la hatua linahitajika',
    atLeastOneStage: 'Ongeza angalau hatua moja',
    mortalityRange: 'Weka asilimia kati ya 0 na 100',
    numberInvalid: 'Weka namba ya sifuri au zaidi',
    activityNameRequired: 'Taja shughuli',
    activityEvery: 'Weka mara ngapi, kwa siku nzima (1 au zaidi)',
    // Mobile: web leaves yup's English default for the 30-character limit.
    countLabelMax: 'Tumia herufi zisizozidi 30',
  },
  searchPlaceholder: 'Tafuta kwa jina la spishi',
  weightUnits: {
    g: 'Gramu (g)',
    kg: 'Kilo (kg)',
  },
};

export default speciesTemplates;
