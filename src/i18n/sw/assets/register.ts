import type en from '../../en/assets/register';

// Swahili for dictionary.assets.register; typed against the English file.
const register: typeof en = {
  // ---- Copied from web dictionary.register (src/dictionaries/sw/assets/assets.json).
  // Its form.methods is dictionary.assets.common.depreciationMethods. ----
  list: {
    labels: {
      listHeader: 'Daftari la Mali',
      code: 'Namba ya Mali',
      asset: 'Mali',
      category: 'Kategoria',
      store: 'Ghala',
      custodian: 'Mwangalizi',
      costCenter: 'Kituo cha Gharama',
      location: 'Ghala / Kituo cha Gharama',
      status: 'Hali',
      netBookValue: 'Thamani Halisi ya Kitabu',
      actions: 'Vitendo',
      newCreateLabel: 'Sajili Mali',
      importLabel: 'Leta Salio la Ufunguzi',
      searchPlaceholder: 'Tafuta mali...',
      allCategories: 'Kategoria Zote',
      allStores: 'Maghala Yote',
      allStatuses: 'Hali Zote',
    },
    status: {
      draft: 'Rasimu',
      active: 'Inatumika',
      under_maintenance: 'Inahudumiwa',
      disposed: 'Imeuzwa/Kuondolewa',
    },
    actionsTitle: {
      labels: {
        edit: 'Hariri',
        activate: 'Amilisha',
        dispose: 'Ondoa/Uza',
        delete: 'Futa',
      },
    },
    dialog: {
      showDialog: {
        title: 'Thibitisha Kufuta?',
        content: 'Ukisema ndiyo, mali hii itafutwa iwapo haina historia ya uchakavu au uuzaji',
      },
    },
  },
  form: {
    title: 'Sajili Mali',
    editTitle: 'Hariri Mali',
    activateTitle: 'Amilisha Mali',
    sections: {
      product: 'Kilichonunuliwa',
      cost: 'Gharama',
      depreciation: 'Uchakavu',
      location: 'Mahali',
    },
    labels: {
      product: 'Bidhaa ya Mali',
      identification: 'Kitambulisho / Namba ya Serial',
      remarks: 'Maelezo',
      acquisitionDate: 'Tarehe ya Ununuzi',
      acquisitionCost: 'Gharama ya Ununuzi',
      salvageValue: 'Thamani ya Mabaki',
      depreciationMethod: 'Mbinu ya Uchakavu',
      usefulLifeMonths: 'Muda wa Matumizi (Miezi)',
      depreciationRate: 'Kiwango cha Uchakavu (% kwa mwaka)',
      depreciationStartDate: 'Tarehe ya Kuanza Uchakavu',
      accumulatedDepreciationBf: 'Uchakavu Uliokusanywa Hadi Sasa',
      store: 'Ghala',
      custodian: 'Mwangalizi',
      costCenter: 'Kituo cha Gharama',
      status: 'Hali',
      postJournal: 'Weka jarida la ubadilishaji mtaji',
      creditLedger: 'Daftari la Kukopeshwa',
      isBookable: 'Inaweza Kuhifadhiwa',
      billingProduct: 'Bidhaa ya Kutoza',
    },
    help: {
      postJournal:
        'Inaandika deni kwenye daftari la mali la kategoria kwa gharama ya ununuzi. Acha bila kuchagua iwapo gharama tayari ipo kwenye madaftari yako.',
      financialsLocked:
        'Uchakavu tayari umetozwa kwa mali hii — gharama na masharti ya uchakavu hayawezi kuhaririwa tena.',
      isBookable: 'Inafanya mali hii ichaguliwe kwenye kalenda ya Uhifadhi wa Mali.',
      billingProduct:
        'Bidhaa/huduma inayoongezwa kwenye mauzo wakati uhifadhi wa mali hii unapotozwa (mfano "Hall Charges"). Si lazima — acha wazi ili kuichagua mwenyewe kila wakati.',
    },
    buttons: {
      save: 'Hifadhi',
      cancel: 'Ghairi',
      activate: 'Amilisha',
    },
    messages: {
      createSuccess: 'Mali imesajiliwa kikamilifu',
      updateSuccess: 'Mali imesasishwa kikamilifu',
      activateSuccess: 'Mali imeamilishwa kikamilifu',
      deleteSuccess: 'Mali imefutwa kikamilifu',
    },
    errors: {
      validation: {
        product: {
          required: 'Chagua bidhaa ya mali',
        },
        identification: {
          required: 'Kitambulisho / namba ya serial inahitajika',
        },
        acquisitionDate: {
          required: 'Tarehe ya ununuzi inahitajika',
        },
        acquisitionCost: {
          required: 'Gharama ya ununuzi inahitajika',
          positive: 'Gharama ya ununuzi lazima iwe zaidi ya 0',
        },
        salvageValue: {
          lessThan: 'Thamani ya mabaki lazima iwe pungufu ya gharama ya ununuzi',
        },
        accumulatedDepreciationBf: {
          max: 'Uchakavu uliokusanywa hauwezi kuzidi gharama ya ununuzi',
        },
        depreciationMethod: {
          required: 'Mbinu ya uchakavu inahitajika',
        },
        usefulLifeMonths: {
          required: 'Muda wa matumizi unahitajika kwa uchakavu wa mstari ulionyooka',
        },
        depreciationRate: {
          required: 'Kiwango cha uchakavu kinahitajika kwa uchakavu wa salio linalopungua',
        },
        depreciationStartDate: {
          required: 'Tarehe ya kuanza uchakavu inahitajika',
        },
        creditLedger: {
          required: 'Chagua daftari la kukopeshwa',
        },
      },
    },
  },
  profile: {
    tabs: {
      overview: 'Muhtasari',
      schedule: 'Ratiba ya Uchakavu',
      disposal: 'Uuzaji/Uondoaji',
    },
    labels: {
      acquisitionCost: 'Gharama ya Ununuzi',
      accumulatedDepreciation: 'Uchakavu Uliokusanywa',
      netBookValue: 'Thamani Halisi ya Kitabu',
      period: 'Kipindi',
      charge: 'Tozo',
      accumulatedAfter: 'Ilokusanywa Baada',
      nbvAfter: 'NBV Baada',
    },
  },
  import: {
    title: 'Leta Salio la Ufunguzi',
    description:
      'Leta mali za kudumu kutoka kwenye kigezo cha Excel cha salio la ufunguzi. Kwa kawaida hakuna jarida litakalowekwa — takwimu zinadhaniwa tayari zipo kwenye madaftari yako.',
    downloadTemplate: 'Pakua Kigezo',
    downloading: 'Inapakua...',
    uploadInstructions:
      'Pakia kigezo kilichojazwa. Safu zenye namba ya serial iliyopo tayari chini ya bidhaa hiyo hiyo zitarukwa, hivyo kupakia tena faili lililorekebishwa ni salama.',
    postJournal: 'Weka jarida la ubadilishaji mtaji kwa upakiaji huu',
    postJournalHelp:
      'Chagua hii tu iwapo mali hizi hazijawahi kurekodiwa kwenye madaftari yako kabisa. Jarida moja huwekwa kwa kila kategoria, likikopesha daftari utakalochagua hapa chini kwa gharama halisi (uchakavu uliokusanywa hadi sasa hukopeshwa moja kwa moja kwenye Daftari la Uchakavu Uliokusanywa la kila kategoria badala yake).',
    selectFile: 'Chagua Faili la Excel',
    removeFile: 'Ondoa Faili',
    uploadAndImport: 'Pakia na Leta',
    importing: 'Inapakia...',
    importAnother: 'Leta Faili Jingine',
    summary: 'Muhtasari wa Uletaji',
    imported: 'Zilizoletwa',
    skipped: 'Zilizorukwa',
    errors: 'Makosa',
    rowErrorsHeader: 'Safu Zilizorukwa',
  },

  // ---- Copied from web dictionary.disposal
  // (src/dictionaries/sw/assets/assets.json). ----
  disposal: {
    form: {
      title: 'Ondoa/Uza Mali',
      labels: {
        disposalDate: 'Tarehe ya Uuzaji/Uondoaji',
        disposalMethod: 'Mbinu ya Uuzaji/Uondoaji',
        proceeds: 'Mapato',
        proceedsLedger: 'Daftari la Mapato',
        costCenter: 'Kituo cha Gharama',
        remarks: 'Maelezo',
        netBookValue: 'Thamani Halisi ya Kitabu Wakati wa Uuzaji',
        gainLoss: 'Faida / (Hasara)',
      },
      methods: {
        sold: 'Imeuzwa',
        scrapped: 'Imetupwa',
        written_off: 'Imefutwa Kabisa',
      },
      buttons: {
        save: 'Ondoa',
        cancel: 'Ghairi',
        undo: 'Tengua Uuzaji',
      },
      messages: {
        success: 'Mali imeuzwa/kuondolewa kikamilifu',
        undoSuccess: 'Uuzaji/uondoaji umetenguliwa kikamilifu',
        undoConfirm:
          'Ukisema ndiyo, uondoaji huu utatenguliwa na mali itarejea kutumika. Hatua hii haiwezi kurudishwa.',
      },
      errors: {
        validation: {
          disposalDate: {
            required: 'Tarehe ya uuzaji/uondoaji inahitajika',
          },
          disposalMethod: {
            required: 'Mbinu ya uuzaji/uondoaji inahitajika',
          },
          proceeds: {
            required: 'Weka mapato ya uuzaji (0 ikiwa hakuna)',
          },
          proceedsLedger: {
            required: 'Chagua daftari la benki au madeni ya mapato',
          },
        },
      },
    },
    dialog: {
      showDialog: {
        title: 'Thibitisha Kutengua Uuzaji?',
        content:
          'Ukisema ndiyo, uuzaji huu utatenguliwa, majarida yake yataondolewa, na mali itarudishwa kutumika',
      },
    },
  },

  // ---- Mobile: maandishi ambayo web huandika kwa Kiingereza au huachia yup. ----
  mobile: {
    validation: {
      positive: 'Lazima iwe zaidi ya 0',
    },
    clearSelection: 'Ondoa chaguo',
    clearFilter: 'Ondoa kichujio',
    templateFileName: 'Kigezo cha Kuleta Daftari la Mali',
    templateFailed: 'Imeshindwa kutengeneza kigezo cha uletaji',
    disposalMissing: 'Rekodi ya uuzaji/uondoaji wa mali hii haikupatikana',
    somethingWentWrong: 'Hitilafu imetokea',
    attachmentName: 'mali',
  },
};

export default register;
