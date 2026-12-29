import type en from '../../en/pos/masters';

// Swahili for src/i18n/en/pos/masters.ts. Keys must match the English file.
const masters: typeof en = {
  access: {
    unsubscribed: 'Shirika lako halijajisajili kwenye {modules}',
    unauthorized: 'Huna ruhusa ya kufikia ukurasa ulioombwa!',
    goToDashboard: 'Nenda kwenye Dashibodi',
    posModule: 'Sehemu ya Mauzo (POS)',
  },
  common: {
    store: 'Stoo',
    productCategory: 'Kategoria ya Bidhaa',
    users: 'Watumiaji',
  },
  picker: {
    clear: 'Futa uchaguzi',
    done: 'Imekamilika',
  },
  outletSelector: {
    label: 'Kituo cha Mauzo',
    allOutlets: 'Vituo Vyote',
  },
  outlets: {
    title: 'Vituo vya Mauzo',
    stores: 'Stoo',
    countersCount: 'Kaunta: {count}',
    usersCount: 'Watumiaji: {count}',
  },
  outletForm: {
    removeCounter: 'Ondoa kaunta',
  },
  priceLists: {
    title: 'Orodha za Bei',
    addPriceList: 'Ongeza Orodha ya Bei',
    priceListExcel: 'Orodha ya Bei kwa Excel',
    confirmDeleteTitle: 'Thibitisha Bei',
    confirmDeleteBody: 'Una uhakika unataka kufuta bei hii?',
    documentTitle: 'Orodha ya Bei kuanzia {date}',
  },
  priceListForm: {
    rowError: 'Bidhaa ya {number}: {message}',
  },
  priceListExcel: {
    title: 'Kiolezo cha Excel',
    effectiveDate: 'Tarehe ya Kuanza Kutumika',
    outlets: 'Vituo vya Mauzo',
    chooseFile: 'Chagua faili',
    noFileChosen: 'Hakuna faili lililochaguliwa',
    upload: 'Pakia',
    or: 'AU',
    downloadPrompt: 'Pakua kiolezo cha Excel ili kuandaa taarifa zako:',
    downloadTemplate: 'Pakua Kiolezo',
    cancel: 'Ghairi',
    effectiveDateRequired: 'Tarehe ya kuanza kutumika inahitajika',
    outletsRequired: 'Angalau kituo kimoja cha mauzo lazima kichaguliwe',
    fileRequired: 'Faili la Excel linahitajika',
    downloadError: 'Hitilafu imetokea wakati wa kupakua kiolezo cha Excel',
  },
  posSettings: {
    title: 'Mipangilio ya {name}',
    moduleNotFound: 'Moduli ya POS haikupatikana kwenye usajili unaoendelea',
  },
  moduleSettings: {
    empty: 'Hakuna mipangilio ya moduli iliyopatikana',
    noChanges: 'Hakuna mabadiliko ya kuhifadhi',
    save: 'Hifadhi',
    failed: 'Hitilafu imetokea',
    infoAbout: 'Kuhusu {name}',
  },
};

export default masters;
