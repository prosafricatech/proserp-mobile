import type en from '../../en/bioProduction/feedProjection';

// Swahili for dictionary.bioProduction.feedProjection; typed against the English file.
const feedProjection: typeof en = {
  // ---- Copied from web dictionary.bioProduction.feedProjection
  // (src/dictionaries/sw/bioProduction/bioProduction.json). ----
  title: 'Makadirio ya chakula',
  help: 'Chakula kinachohitajika siku zijazo. Kwa kila siku: wanyama walio hai (ukiondoa vifo vya kawaida vya hatua) mara uzito wao wa wastani, mara kiwango cha kulisha kwa uzito huo kutoka jedwali la kulisha la kiolezo cha spishi (kinashuka kati ya kiwango cha mwanzo na cha mwisho cha kila kundi la uzito), kinalishwa kama chakula cha kundi hilo. Uzito unafuata jinsi kundi lilivyokua kwenye vipimo vyake vya hivi karibuni; bila hivyo unafuata hatua za kiolezo. Gharama hutumia wastani wa gharama kwa kilo ambayo chakula hicho kilitolewa hivi karibuni.',
  nextDays: 'Siku {days} zijazo',
  period: 'Kuanzia {from} hadi {to}',
  batches: 'makundi {count} yaliyo wazi',
  weekOf: 'Wiki ya {date}',
  totalFeed: 'Chakula kinachohitajika',
  estimatedCost: 'Gharama inayokadiriwa',
  feed: 'Chakula',
  quantityKg: 'Kiasi (kg)',
  ratePerKg: 'Gharama kwa kg',
  cost: 'Gharama',
  stage: 'Hatua',
  days: 'Siku',
  weight: 'Uzito wa wastani',
  rate: 'Wastani wa kiwango cha kulisha',
  rateHint:
    'Kiwango cha kulisha ni wastani wa siku za kila hatua katika kipindi kinachoonyeshwa, kama % ya uzito wa mwili wa {animals} kwa siku. Hushuka {animals} wanapokua, kwa hiyo kipindi kirefu huonyesha wastani wa chini.',
  unassigned: 'Bidhaa ya chakula haijawekwa',
  nothing:
    'Hakuna chakula kinachokadiriwa. Jaza jedwali la kulisha kwenye kiolezo cha spishi, na hakikisha kundi lina uzito wa kuanzia.',
  overdue:
    'Makundi {count} yamekaa kwenye hatua zao kupita siku zinazotarajiwa; yanakadiriwa kama yalivyo sasa, kwa uzito lengwa wa hatua.',
  skipped:
    'Yameachwa: {noWeight} bila uzito wa kuanzia, {noPlan} yasiyolingana na hatua ya kiolezo, {noTable} ambayo kiolezo chake cha spishi hakina jedwali la kulisha.',
  note: 'Ni makadirio, si rekodi: uzito wa kundi unafuata vipimo vya hivi karibuni, na siku za hatua na vifo vinatoka kwenye kiolezo.',
  loadFailed: 'Makadirio ya chakula hayakuweza kupakiwa.',
  nextMonths: 'Miezi {months}',
  wholeCycle: 'Mzunguko mzima',
  viewQuantity: 'Kiasi',
  viewAmount: 'Kiasi cha pesa',
  amountNote:
    'Kiasi cha pesa kinatumia gharama ya hivi karibuni kwa kg ya kila chakula; chakula kisicho na historia ya gharama hakionyeshi kiasi.',
  cycleNote: 'Mzunguko mzima unaendesha kila kundi hadi mwisho wa hatua ya mwisho ya kiolezo.',
  noRateAmount: 'Hakuna gharama ya hivi karibuni kwa: {feeds}. Hazimo kwenye kiasi cha pesa.',
  expectedFcr: 'FCR inayotarajiwa',
  fcrCheck:
    'Makadirio yanadhania FCR ya {fcr}, ambayo si ya kawaida. Angalia viwango vya jedwali la kulisha na uzito wa kundi.',
  growthTemplate:
    'Kundi hili halina vipimo viwili vya hivi karibuni, kwa hiyo ukuaji wake unafuata hatua za kiolezo. Ongeza sampuli za uzito zenye tofauti ya siku chache ili makadirio yafuate ukuaji halisi.',
  growthTemplateMany:
    'Makundi {count} hayana vipimo viwili vya hivi karibuni, kwa hiyo ukuaji wao unafuata hatua za kiolezo.',
  inStock: 'Kwenye stoo (kg)',
  runsOut: 'Inaisha',
  toBuy: 'Ya kununua',
  lasts: 'Inatosha',
  runsOutWarning: 'Stoo haitatosha kwa kipindi hiki: {feeds}. Agiza kabla ya hapo.',
  stockNote: 'Stoo ni kile ambacho kituo cha gharama cha shamba kinashikilia sasa.',
  buyValue: 'Thamani ya kununua',

  // ---- Mobile: web hardcodes this in English (FeedProjection.tsx passes 'animals' to animalText
  // when the caller names no species label, as on the dashboard). ----
  animals: 'wanyama',
};

export default feedProjection;
