import type en from '../../en/bioProduction/reports';

// Swahili for dictionary.bioProduction.reports; typed against the English file.
const reports: typeof en = {
  // ---- Copied from web dictionary.bioProduction.reports
  // (src/dictionaries/sw/bioProduction/bioProduction.json). ----
  pageTitle: 'Ripoti',
  cards: {
    'group-cost': {
      title: 'Gharama kwa kundi',
      description:
        'Kila kundi la vitengo liligharimu nini na lilizalisha nini, kila kundi likihesabu makundi yaliyo ndani yake.',
    },
    'batch-performance': {
      title: 'Utendaji wa makundi ya wanyama',
      description:
        'Mstari mmoja kwa kila kundi: vifo, FCR, uzito, gharama hadi sasa na gharama kwa mnyama. Linganisha makundi na vizimba.',
    },
    mortality: {
      title: 'Vifo',
      description:
        'Vifo kwa kundi la wanyama, kundi la vitengo, kitengo, hatua, sababu au mwezi, vikubwa kwanza. Ona hasara ziko wapi.',
    },
    feed: {
      title: 'Chakula kilichotumika',
      description:
        'Chakula kilichotolewa kwa bidhaa, kundi, kitengo, kundi la wanyama au mwezi, kwa kilo na gharama, pamoja na gharama kwa kilo.',
    },
    'harvest-output': {
      title: 'Mavuno na mazao',
      description:
        'Kilichotoka kwenye makundi kwenda stoo: wanyama waliovunwa na mazao yaliyokusanywa, pamoja na gharama na gharama kwa kipimo.',
    },
    'feed-projection': {
      title: 'Makadirio ya chakula',
      description:
        'Chakula ambacho makundi yako yaliyo wazi yatahitaji kwa siku 30 hadi mwaka mmoja, au hadi mwisho wa mzunguko wao: kwa kundi, kwa kundi na hatua, au kwa chakula, pamoja na kilichopo stoo na cha kununua.',
    },
  },
  filters: {
    farm: 'Shamba',
    from: 'Kuanzia',
    to: 'Hadi',
    group: 'Kundi',
    species: 'Spishi',
    status: 'Hali',
    groupBy: 'Panga kwa',
    period: 'Kipindi',
  },
  presets: {
    last7: 'Siku 7 zilizopita',
    last30: 'Siku 30 zilizopita',
    thisMonth: 'Mwezi huu',
    lastMonth: 'Mwezi uliopita',
    thisYear: 'Mwaka huu',
  },
  status: {
    open: 'Yaliyo wazi',
    closed: 'Yaliyofungwa',
  },
  groupBy: {
    batch: 'Kundi la wanyama',
    group: 'Kundi la vitengo',
    unit: 'Kitengo',
    stage: 'Hatua',
    cause: 'Sababu',
    month: 'Mwezi',
    product: 'Bidhaa',
  },
  run: 'Onyesha ripoti',
  total: 'Jumla',
  noData: 'Hakuna cha kuonyesha kwa vichujio hivi.',
  excelError: 'Faili la Excel halikuweza kutengenezwa. Jaribu tena.',
  printedBy: 'Imechapishwa na',
  printedOn: 'Imechapishwa tarehe',
  columns: {
    units: 'Vitengo',
    batches: 'Makundi yaliyo wazi',
    animals_alive: 'Hai sasa',
    feed_cost: 'Chakula',
    other_input_cost: 'Dawa na nyingine',
    expense_cost: 'Gharama nyingine',
    total_cost: 'Jumla ya gharama',
    cost_per_unit: 'Gharama kwa kitengo',
    deaths: 'Vifo',
    harvest_animals: 'Waliovunwa',
    harvest_quantity: 'Kiasi cha mavuno',
    fcr: 'FCR',
    batch: 'Kundi',
    species: 'Spishi',
    group: 'Kundi la vitengo',
    unit: 'Kitengo',
    stage: 'Hatua',
    start: 'Lilianza',
    days: 'Siku',
    stocked: 'Waliowekwa',
    alive: 'Hai',
    mortality_pct: 'Vifo %',
    weight_g: 'Uzito wastani (g)',
    feed_kg: 'Chakula (kg)',
    cost: 'Gharama',
    cost_per_stocked: 'Gharama kwa mnyama aliyewekwa',
    harvested: 'Waliovunwa',
    share: 'Sehemu ya vifo vyote',
    product: 'Chakula',
    quantity: 'Kiasi',
    kg: 'Chakula (kg)',
    cost_per_kg: 'Gharama kwa kilo',
    feedings: 'Siku za kulisha',
    type: 'Aina',
    animals: 'Wanyama waliovunwa',
    weight_now_g: 'Uzito sasa (g)',
    weight_end_g: 'Uzito mwishoni (g)',
    growth: 'Ukuaji kutoka',
    gain_kg: 'Ongezeko la uzito (kg)',
    note: 'Maelezo',
    weight_from: 'Uzito wa kuanza (g)',
    weight_to: 'Uzito wa mwisho (g)',
    rate_pct: 'Wastani wa kiwango cha kulisha %',
    feeds: 'Chakula',
    on_hand_kg: 'Kilichopo stoo (kg)',
    runs_out: 'Kinaisha',
    short_kg: 'Cha kununua (kg)',
    units_short: 'Cha kununua (vipimo)',
    rate_per_kg: 'Gharama kwa kilo',
    buy_cost: 'Thamani ya kununua',
  },
  notes: {
    'group-cost': [
      'Kila kundi linahesabu kila kitu kilicho ndani ya makundi yaliyo chini yake. Gharama, vifo na mavuno huenda kwenye kitengo vilichorekodiwa.',
      'Makundi yaliyo wazi na Hai sasa ni kufikia sasa, bila kujali tarehe. FCR inahusishwa na kitengo ambacho kundi la wanyama liko sasa.',
    ],
    'batch-performance': [
      'Inaorodhesha makundi yaliyofanya kazi wakati wowote katika tarehe. Gharama, vifo, chakula na FCR ni takwimu tangu mwanzo wa kundi hadi tarehe ya Hadi, si tarehe zilizochaguliwa tu.',
      'Gharama ni chakula, dawa na gharama nyingine zilizotozwa kwa kundi. Uzito wastani ni sampuli ya mwisho ya uzito, au uzito wa kuanzia kama hakuna sampuli. FCR ya jumla inahesabu makundi yenye uzito tu.',
    ],
    mortality: [
      'Vifo vilivyorekodiwa katika tarehe, vikubwa kwanza (kwa mwezi, kwa mpangilio wa tarehe). Kifo huenda kwenye kitengo kilichorekodiwa. Kiasi cha hasara kilichozidi kiwango cha hatua kiko kwenye kichupo cha Hatua cha kila kundi.',
    ],
    feed: [
      'Kiasi kiko katika kipimo cha bidhaa ya chakula. Chakula (kg) kinahesabu chakula chenye kipimo chenye usawa wa uzito katika Vipimo; chakula kingine kinaonyesha kiasi na gharama bila kilo.',
      'Siku za kulisha zinahesabu kila kundi na siku mara moja. Chakula huenda kwenye kitengo kilichorekodiwa. Gharama ni gharama ya stoo ya kilichotolewa.',
    ],
    'harvest-output': [
      'Kilichotoka kwenye makundi kwenda stoo katika tarehe, kwa bidhaa, pamoja na gharama iliyobebwa. Gharama kwa kipimo ni gharama ya kipimo kimoja cha bidhaa, kama kilo moja au yai moja.',
      'Hakuna mstari wa jumla kwa sababu bidhaa zina vipimo tofauti. Mavuno au ukusanyaji huenda kwenye kitengo kilichorekodiwa.',
    ],
    'feed-projection': [
      'Inaangalia mbele kuanzia leo makundi yaliyo wazi ya shamba, kwa hiyo Kuanzia na Hadi hazitumiki. Chakula kinatoka kwenye jedwali la kulisha la kiolezo cha spishi, kwa uzito ambao kundi linatarajiwa kuwa nao kila siku.',
      'Ukuaji unafuata vipimo vya uzito vya kundi lenyewe vinapokuwa viwili vilivyochukuliwa kwa umbali wa siku 5 hadi 45 (Vipimo); vinginevyo unafuata kiolezo (Kiolezo). Vifo vinafuata vifo vya kawaida vya kiolezo, si vifo halisi vya kundi.',
      'FCR inayotarajiwa ni chakula kilichogawanywa kwa uzito ulioongezeka: matokeo ya makadirio, si lengo. Kiwango cha kulisha ni wastani wa siku zinazoonyeshwa, kwa hiyo huwa chini kwa kipindi kirefu.',
      'Kilichopo stoo ni salio la kituo cha gharama cha shamba, kwa vyakula vyenye kipimo cha uzito. Gharama inatumia gharama ya karibuni kwa kilo ya kila chakula. Makundi yasiyoweza kukadiriwa yanaorodheshwa na sababu.',
    ],
  },
  summary: 'Muhtasari',
  page: 'Ukurasa',
  preparedBy: 'Imeandaliwa na',
  verifiedBy: 'Imehakikiwa na',
  approvedBy: 'Imeidhinishwa na',
  signature: 'Sahihi',
  periods: {
    '30': 'Siku 30 zijazo',
    '60': 'Siku 60 zijazo',
    '90': 'Siku 90 zijazo',
    '180': 'Miezi 6 ijayo',
    '270': 'Miezi 9 ijayo',
    '365': 'Miezi 12 ijayo',
    cycle: 'Mzunguko mzima',
  },
};

export default reports;
