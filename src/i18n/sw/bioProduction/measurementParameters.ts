import type en from '../../en/bioProduction/measurementParameters';

// Swahili for dictionary.bioProduction.measurementParameters; typed against the English file.
const measurementParameters: typeof en = {
  // ---- Copied from web dictionary.bioProduction.measurementParameters
  // (src/dictionaries/sw/bioProduction/bioProduction.json). ----
  pageTitle: 'Vigezo vya Vipimo',
  new: 'Kigezo Kipya',
  newTitle: 'Kigezo Kipya cha Kipimo',
  editTitle: 'Hariri {name}',
  searchPlaceholder: 'Tafuta vigezo',
  allTypes: 'Aina zote za vitengo',
  labels: {
    name: 'Kigezo',
    unit: 'Kipimo (si lazima)',
    decimals: 'Desimali',
    types: 'Hupimwa kwenye',
    limits: 'Mipaka',
    watch: 'Angalia',
    critical: 'Hatari',
    min: 'Chini kabisa',
    max: 'Juu kabisa',
    status: 'Hali',
  },
  placeholders: {
    unit: 'mf. mg/L, °C',
  },
  help: {
    legacyUnit:
      'Inaonyeshwa kama "{label}" kabla vipimo kuchaguliwa kwenye orodha. Chagua kipimo kuibadilisha, au hifadhi ili kuiondoa.',
    types: 'Aina za vitengo kinapimwa. Acha wazi kukionyesha kwa kila aina ya kitengo.',
    limits:
      'Angalia ni kiwango ambacho kipimo kinapaswa kubaki: nje yake, kipimo kinawekewa alama ya njano. Hatari inazunguka kiwango cha kuangalia: nje yake, kipimo kinawekewa alama nyekundu. Acha mpaka wazi kama haujalishi.',
  },
  messages: {
    deleteContent:
      'Kigezo hiki kitaondolewa. Kigezo chenye vipimo hakiwezi kufutwa; kiweke kisichotumika badala yake.',
    watch: 'Nje ya kiwango cha kuangalia ({range})',
    critical: 'Nje ya kiwango cha hatari ({range})',
  },
  validation: {
    nameRequired: 'Jina la kigezo linahitajika',
    numberInvalid: 'Weka nambari',
    decimalsInvalid: 'Weka nambari kamili kutoka 0 hadi 6',
  },
  status: {
    ok: 'Kawaida',
    watch: 'Angalia',
    critical: 'Hatari',
  },
};

export default measurementParameters;
