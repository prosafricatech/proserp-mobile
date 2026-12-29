import type en from '../../en/procurement/products';

// Swahili for src/i18n/en/procurement/products.ts. Keys must match the English file.
const products: typeof en = {
  access: {
    unauthorized: 'Huna ruhusa ya kufikia ukurasa ulioombwa!',
    unsubscribed: 'Shirika lako halijajisajili kwenye {modules}',
    goToDashboard: 'Nenda kwenye Dashibodi',
  },
  actions: {
    productActions: 'Vitendo vya Bidhaa',
    editProduct: 'Hariri Bidhaa',
    editService: 'Hariri Huduma',
    deleteFailed: 'Imeshindwa kufuta bidhaa',
    clear: 'Futa uchaguzi',
  },
  tabs: {
    pictures: 'Picha',
  },
  gallery: {
    photoCount: 'Picha {count}',
    photosCount: 'Picha {count}',
    addPhotos: 'Ongeza Picha',
    main: 'Kuu',
    noPhotos: 'Bado hakuna picha.',
    noPhotosHint: ' Gusa "Ongeza Picha" ili kupakia.',
    selectPhotos: 'Gusa ili kuchagua picha',
    photoTypes: 'JPG, PNG, GIF, BMP, WEBP · hadi MB 10 kila moja · unaweza kuchagua nyingi',
    permissionDenied: 'Ruhusu ufikiaji wa picha kwenye Settings ili kuongeza picha za bidhaa.',
    cancel: 'Ghairi',
    upload: 'Pakia',
    uploadCount: 'Pakia ({count})',
    removePhoto: 'Ondoa picha',
    deleteTitle: 'Futa Picha',
    deleteContent: 'Una uhakika unataka kufuta picha hii? Kitendo hiki hakiwezi kutenduliwa.',
    delete: 'Futa',
    uploadSuccess: 'Picha zimepakiwa kikamilifu',
    uploadFailed: 'Imeshindwa kupakia',
    setMainSuccess: 'Picha kuu imesasishwa',
    setMainFailed: 'Imeshindwa kuweka picha kuu',
    deleteSuccess: 'Picha imefutwa',
    deleteFailed: 'Imeshindwa kufuta',
    reorderSuccess: 'Mpangilio umehifadhiwa',
    reorderFailed: 'Imeshindwa kupanga upya',
    moveEarlier: 'Sogeza mbele',
    moveLater: 'Sogeza nyuma',
    previous: 'Picha iliyotangulia',
    next: 'Picha inayofuata',
    close: 'Funga',
    counter: '{current} / {total}',
    photo: 'Picha ya bidhaa',
  },
  secondaryUnits: {
    deleteFailed: 'Imeshindwa kufuta kipimo',
  },
  excelTemplate: {
    withStock: 'Pamoja na Stoku',
    withAverageCost: 'Pamoja na Gharama ya Wastani',
    costCenter: 'Kituo cha Gharama',
    notSpecified: 'Haijabainishwa',
  },
  excelImport: {
    chooseFile: 'Chagua Faili',
    noFileChosen: 'Hakuna faili iliyochaguliwa',
    fileRequired: 'Tafadhali chagua faili',
  },
};

export default products;
