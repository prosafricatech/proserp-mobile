import type en from '../../en/bioProduction/farms';

// Swahili for dictionary.bioProduction.farms; typed against the English file.
const farms: typeof en = {
  // ---- Copied from web dictionary.bioProduction.farms
  // (src/dictionaries/sw/bioProduction/bioProduction.json). ----
  pageTitle: 'Mashamba',
  new: 'Shamba Jipya',
  newTitle: 'Shamba Jipya',
  editTitle: 'Hariri: {name}',
  labels: {
    name: 'Jina la shamba',
    address: 'Mahali / anwani',
    status: 'Hali',
    costCenter: 'Kituo cha gharama',
    productionUnits: 'Vitengo vya uzalishaji',
    users: 'Watumiaji',
    inputCategories: 'Kategoria za bidhaa za pembejeo',
    outputCategories: 'Kategoria za bidhaa za mazao',
  },
  costCenterMode: {
    heading: 'Kituo cha gharama',
    create: 'Unda kituo kipya cha gharama kwa shamba hili',
    adopt: 'Tumia kituo cha gharama kilichopo',
    adoptHelp:
      'Uzalishaji na mauzo vitaingia kwenye kituo kimoja cha gharama, na historia yake ikibaki. Chagua kile ambacho duka au mradi tayari unatumia.',
    createHelp: 'Kituo cha gharama chenye jina la shamba kitaundwa.',
    fixedHelp: 'Kituo cha gharama hakibadiliki baada ya shamba kuundwa.',
    select: 'Kituo cha gharama',
  },
  messages: {
    deleteContent:
      'Una uhakika unataka kufuta shamba hili? Kituo chake cha gharama kinabaki isipokuwa shamba ndilo lililokiunda.',
  },
  validation: {
    nameRequired: 'Jina la shamba linahitajika',
    costCenterRequired: 'Chagua kituo cha gharama cha kutumia',
  },
  searchPlaceholder: 'Tafuta kwa jina la shamba au mahali',
  help: {
    users:
      'Watu wanaofanya kazi kwenye shamba hili. Wao pekee, na watu wanaoweza kuona vituo vyote vya gharama, ndio wanaoweza kuona shamba na vitengo, makundi na rekodi zake. Unaongezwa kiotomatiki unapounda shamba.',
    inputCategories:
      'Ni bidhaa za kategoria hizi tu zinazoweza kulishwa, kutibiwa au kutumika kwenye shamba hili. Acha wazi kuruhusu bidhaa yoyote.',
    outputCategories:
      'Ni bidhaa za kategoria hizi tu zinazoweza kuvunwa au kukusanywa stoo kutoka shamba hili. Acha wazi kuruhusu bidhaa yoyote.',
  },
};

export default farms;
