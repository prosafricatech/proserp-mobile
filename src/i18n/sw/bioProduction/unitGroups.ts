import type en from '../../en/bioProduction/unitGroups';

// Swahili for dictionary.bioProduction.unitGroups; typed against the English file.
const unitGroups: typeof en = {
  // ---- Copied from web dictionary.bioProduction.unitGroups
  // (src/dictionaries/sw/bioProduction/bioProduction.json). ----
  pageTitle: 'Makundi ya Vitengo',
  new: 'Kundi Jipya la Vitengo',
  newTitle: 'Kundi Jipya la Vitengo',
  editTitle: 'Hariri: {name}',
  labels: {
    farm: 'Shamba',
    parent: 'Ndani ya kundi',
    name: 'Jina la kundi',
    code: 'Msimbo',
    description: 'Maelezo',
    status: 'Hali',
    units: 'Vitengo vya uzalishaji katika kundi hili (bila makundi yaliyo ndani yake)',
    unitsShort: 'vitengo',
    groups: 'Makundi yaliyo ndani ya kundi hili',
    groupsShort: 'makundi',
  },
  placeholders: {
    name: 'mfano: Mstari 3, au Kundi 1',
  },
  help: {
    code: 'Msimbo mfupi kwa matumizi yako, kama M3. Si lazima.',
  },
  noParent:
    'Acha tupu kwa kundi la juu, kama Mstari. Chagua kundi ili kuweka hili ndani yake, kama Kundi 1 ndani ya Mstari 3.',
  messages: {
    deleteContent:
      'Una uhakika unataka kufuta kundi hili? Lazima lisiwe na vitengo vya uzalishaji wala makundi ndani yake.',
  },
  validation: {
    farmRequired: 'Chagua shamba',
    nameRequired: 'Jina la kundi linahitajika',
    // Mobile: web leaves yup's English default for the 20-character limit.
    codeMax: 'Tumia herufi zisizozidi 20',
  },
  searchPlaceholder: 'Tafuta kwa jina la kundi',
  costReport: 'Fungua ripoti ya Gharama kwa kundi',
};

export default unitGroups;
