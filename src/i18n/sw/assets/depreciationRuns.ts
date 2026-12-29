import type en from '../../en/assets/depreciationRuns';

// Swahili for dictionary.assets.depreciationRuns; typed against the English file.
const depreciationRuns: typeof en = {
  // ---- Copied from web dictionary.depreciationRuns
  // (src/dictionaries/sw/assets/assets.json). ----
  autoRun: {
    button: 'Kiotomatiki',
    statusOn: 'Imewashwa',
    statusOff: 'Imezimwa',
    title: 'Uchakavu wa Kiotomatiki',
    intro:
      'Uchakavu unapostiwa kiotomatiki tu pale hili linapowashwa. Kabla ya hapo, uendeshaji unapostiwa kwa mkono.',
    notSetUp: 'Uchakavu wa kiotomatiki haujawekwa kwa shirika hili.',
    labels: {
      enabled: 'Posti uchakavu kiotomatiki',
      timing: 'Wakati wa kupost',
      monthEnd: 'Siku ya mwisho ya kila mwezi',
      dayOfNextMonth: 'Kuanzia siku fulani ya mwezi unaofuata',
      runDay: 'Siku ya mwezi (1 hadi 28)',
      startMonth: 'Mwezi wa kwanza wa kupost',
      narration: 'Maelezo',
      postedAs: 'Inapostiwa kama',
      notifyPosted: 'Arifu uendeshaji unapopostiwa',
      notifySkipped: 'Arifu mwezi unaposhindwa kupostiwa',
      notifyUsers: 'Arifu watu hawa',
      latestPosted: 'Mwezi wa mwisho uliopostiwa',
      nextMonth: 'Mwezi unaofuata kupostiwa',
      lastRun: 'Uendeshaji wa mwisho wa kiotomatiki',
      lastProblem: 'Ulisimama kwa sababu',
    },
    helper: {
      monthEnd:
        'Inapost mwezi siku yake ya mwisho, katika uendeshaji wa usiku saa 23:50 UTC (saa 02:50 Dar es Salaam).',
      dayOfNextMonth:
        'Inapost mwezi uliopita kuanzia siku hii. Usiku ukikosa, usiku unaofuata unafidia.',
      startMonth:
        'Inatumika hadi uendeshaji wa kwanza uwepo. Baada ya hapo inaendelea kutoka mwezi wa mwisho uliopostiwa.',
      startMonthRequired: 'Inahitajika: hakuna uendeshaji wa uchakavu uliopostiwa bado.',
      narration: 'Tumia {month} kwa kipindi, mfano "Oktoba 2026".',
      timezone:
        'Kila uendeshaji unapewa tarehe ya dakika ya mwisho (23:59:59) ya siku ya mwisho ya mwezi wake, kwa saa za {timezone}, saa ambazo hii ilihifadhiwa.',
      notifyUsers: 'Acha wazi kuarifu kila mwenye uwezo wa kupost uchakavu.',
    },
    buttons: {
      save: 'Hifadhi',
      cancel: 'Ghairi',
    },
    messages: {
      saved: 'Mipangilio ya uchakavu wa kiotomatiki imehifadhiwa',
    },
  },
  list: {
    labels: {
      listHeader: 'Uendeshaji wa Uchakavu',
      period: 'Kipindi',
      assetsCount: 'Mali',
      totalDepreciation: 'Jumla ya Uchakavu',
      status: 'Hali',
      postedBy: 'Iliwekwa na',
      actions: 'Vitendo',
      newRunLabel: 'Uendeshaji Mpya wa Uchakavu',
      year: 'Mwaka',
      allYears: 'Miaka Yote',
    },
    status: {
      draft: 'Rasimu',
      posted: 'Imewekwa',
    },
    actionsTitle: {
      labels: {
        view: 'Ona',
        rollback: 'Rudisha Nyuma',
      },
    },
    dialog: {
      showDialog: {
        title: 'Thibitisha Kurudisha Nyuma?',
        content:
          'Ukisema ndiyo, kila kiingilio na jarida katika uendeshaji huu vitaondolewa na mali zitarudi kwenye takwimu zao za awali za uchakavu. Ni uendeshaji wa mwisho tu unaoweza kurudishwa nyuma.',
      },
    },
  },
  form: {
    title: 'Uendeshaji Mpya wa Uchakavu',
    steps: {
      period: 'Chagua Kipindi',
      preview: 'Kagua',
      posted: 'Imewekwa',
    },
    labels: {
      period: 'Kipindi',
      narration: 'Maelezo',
    },
    preview: {
      heading: 'Kagua kabla ya kuweka',
      noLines: 'Hakuna uchakavu wa kutoza kwa kipindi hiki.',
      assetsCount: 'mali',
      categoryHeader: 'Kwa Kategoria',
      journalPreview: 'Majarida yatakayowekwa (moja kwa kila kategoria)',
      totalCharge: 'Jumla ya Gharama kwa Kipindi',
      debit: 'Madeni',
      credit: 'Mikopo',
      amount: 'Kiasi',
      missingMappings:
        'Kategoria hizi zina mali za kuchakaa lakini hazina uunganishaji wa daftari. Ziweke chini ya Wakuu → Uunganishaji wa Daftari kwanza:',
    },
    buttons: {
      preview: 'Kagua',
      post: 'Weka Uendeshaji',
      back: 'Rudi',
      cancel: 'Ghairi',
      close: 'Funga',
    },
    messages: {
      postSuccess: 'Uendeshaji wa uchakavu umewekwa kikamilifu',
      rollbackSuccess: 'Uendeshaji wa uchakavu umerudishwa nyuma kikamilifu',
    },
    errors: {
      validation: {
        period: {
          required: 'Chagua kipindi cha kuendesha',
        },
      },
    },
  },
  view: {
    title: 'Uendeshaji wa Uchakavu',
    labels: {
      asset: 'Mali',
      category: 'Kategoria',
      costCenter: 'Kituo cha Gharama',
      charge: 'Tozo',
      accumulatedAfter: 'Ilokusanywa Baada',
      nbvAfter: 'NBV Baada',
      journal: 'Jarida',
    },
  },

  // ---- Mobile: maandishi ambayo web huandika kwa Kiingereza au huchukua kwenye kamusi nyingine,
  // na yanayohitajika na vidhibiti vya simu. ----
  mobile: {
    pdf: 'PDF',
    excel: 'Excel',
    exportFailed: 'Faili halikuweza kutengenezwa',
    yes: 'Ndiyo',
    somethingWentWrong: 'Hitilafu imetokea',
    months: [
      'Januari',
      'Februari',
      'Machi',
      'Aprili',
      'Mei',
      'Juni',
      'Julai',
      'Agosti',
      'Septemba',
      'Oktoba',
      'Novemba',
      'Desemba',
    ],
    clearMonth: 'Futa mwezi',
  },
};

export default depreciationRuns;
