import type en from '../../en/procurement/storeOps';

// Swahili for src/i18n/en/procurement/storeOps.ts. Keys must match the English file.
const storeOps: typeof en = {
  common: {
    from: 'Kuanzia',
    to: 'Hadi',
    close: 'Funga',
    cancel: 'Ghairi',
    yes: 'Ndiyo',
    pdf: 'PDF',
    selectProduct: 'Chagua Bidhaa',
    somethingWentWrong: 'Kuna hitilafu imetokea',
  },
  transfers: {
    typeLabel: 'Aina',
    types: {
      external: 'Nje',
      costCenterChange: 'Kubadilisha Kituo cha Gharama',
      internal: 'Ndani',
    },
    directionLabel: 'Mwelekeo',
    directions: {
      all: 'Zote',
      in: 'Zinazoingia',
      out: 'Zinazotoka',
    },
    actions: {
      view: 'Angalia {transferNo}',
      edit: 'Hariri {transferNo}',
      receive: 'Pokea {transferNo}',
      delete: 'Futa {transferNo}',
    },
    deleteDialog: {
      title: 'Thibitisha Kufuta?',
      message: 'Ukibofya ndiyo, uhamisho huu wa bidhaa utafutwa',
    },
    trns: {
      title: 'TRN za Uhamisho',
      view: 'Angalia {trnNo}',
      unreceive: 'Batilisha upokeaji wa {trnNo}',
      unreceiveTitle: 'Thibitisha Kubatilisha Upokeaji',
      unreceiveMessage: 'Una uhakika unataka kubatilisha upokeaji wa muamala huu?',
      somethingWentWrong: 'Kuna hitilafu imetokea.',
    },
    receiveForm: {
      costCenter: 'Kituo cha Gharama:',
    },
    itemForm: {
      unit: 'Kipimo',
    },
    expand: 'Onyesha maelezo',
  },
  transferDocument: {
    title: 'UHAMISHO WA BIDHAA',
    transferDate: 'Tarehe ya Uhamisho',
    costCenter: 'Kituo cha Gharama',
    store: 'Stoo',
    transferredBy: 'Imehamishwa na',
    items: 'BIDHAA ZILIZOHAMISHWA',
    sn: 'Na.',
    product: 'Bidhaa',
    quantity: 'Kiasi',
    noItems: 'Hakuna bidhaa za uhamisho zilizopatikana',
    vehicleInformation: 'Taarifa za Gari',
    driverInformation: 'Taarifa za Dereva',
    narration: 'Maelezo',
  },
  trnDocument: {
    title: 'HATI YA KUPOKEA UHAMISHO',
    transferNo: 'Namba ya Uhamisho',
    dateReceived: 'Tarehe ya Kupokea',
    receivedBy: 'Imepokelewa na',
    items: 'BIDHAA ZILIZOPOKELEWA',
    noItems: 'Hakuna bidhaa zilizopokelewa',
    remarks: 'MAONI',
  },
  adjustments: {
    actions: {
      view: 'Angalia',
      edit: 'Hariri',
      delete: 'Futa',
    },
    deleteDialog: {
      title: 'Thibitisha Kufuta Marekebisho ya Stoo',
      message: 'Una uhakika unataka kufuta marekebisho haya ya stoo?',
    },
    excel: {
      chooseFile: 'Chagua faili',
      noFile: 'Hakuna faili iliyochaguliwa',
    },
    approval: {
      title: 'Idhini ya Marekebisho ya Stoo',
      approvalDate: 'Tarehe na Saa ya Idhini',
      remarks: 'Maoni',
      reject: 'Kataa',
      hold: 'Sitisha',
      approve: 'Idhinisha',
      remarksRequired: 'Maoni yanahitajika',
      recorded: 'Idhini ya marekebisho ya stoo imehifadhiwa',
      pendingLevelNotFound: 'Ngazi ya idhini inayosubiriwa haikupatikana',
    },
  },
  adjustmentDocument: {
    title: 'MAREKEBISHO YA STOO',
    adjustmentDate: 'Tarehe ya Marekebisho',
    store: 'Stoo',
    costCenter: 'Kituo cha Gharama',
    unit: 'Kipimo',
    qtyBefore: 'Kiasi Kabla',
    qtyAfter: 'Kiasi Baada',
    stockChange: 'Mabadiliko ya Stoo',
    unitCost: 'Gharama ya Kipimo',
    valueChange: 'Mabadiliko ya Thamani',
    noItems: 'Hakuna bidhaa za marekebisho zilizopatikana',
    totalValueChange: 'Jumla ya Mabadiliko ya Thamani',
    adjustmentReason: 'Sababu ya Marekebisho',
    postedBy: 'Imewekwa na',
    narration: 'Maelezo',
  },
};

export default storeOps;
