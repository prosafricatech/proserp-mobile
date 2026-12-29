import type en from '../../en/projectManagement/updates';

// Swahili for dictionary.projectManagement.updates; typed against the English file.
const updates: typeof en = {
  // ---- Web dictionary.projectManagement.updates (sw/projectManagement/projectsCore.json). ----
  list: {
    fromDate: 'Kuanzia Tarehe',
    toDate: 'Hadi Tarehe',
    confirmDeleteText: 'Una uhakika unataka kufuta Sasisho hili?',
    noTaskProgress: 'Hakuna maendeleo ya kazi yaliyorekodiwa.',
    noMaterialsUsed: 'Hakuna vifaa vilivyotumika.',
    tabs: {
      description: 'Maelezo',
      tasksProgress: 'Maendeleo ya Kazi',
    },
    materialsUsed: 'Vifaa Vilivyotumika:',
  },

  // ---- Web dictionary.projectManagement.taskProgress (projectsCore.json). ----
  taskProgress: {
    projectTaskRequired: 'Kazi ya Mradi inahitajika',
    quantityRequired: 'Kiasi kinahitajika',
    quantityPositive: 'Kiasi lazima kiwe kikubwa kuliko sifuri',
    exceedProjectBalance: 'Kiasi hakipaswi kuzidi salio lililobaki la mradi: {remaining} {unit}.',
    exceedSubcontractBalance:
      'Kiasi hakipaswi kuzidi salio la mkataba mdogo: {remainingSub} {unit}. Salio la mradi: {remaining} {unit}.',
    executionDate: 'Tarehe ya Utekelezaji',
    subcontractOptional: 'Mkataba Mdogo (Si lazima)',
    projectTask: 'Kazi ya Mradi',
    quantityExecuted: 'Kiasi Kilichotekelezwa',
    remarks: 'Maoni',
    taskProgressTabs: 'Vichupo vya maendeleo ya kazi',
    materialUsed: 'Vifaa Vilivyotumika',
    add: 'Ongeza',
    done: 'Imekamilika',
  },

  // ---- Web dictionary.forms.projects.updates (sw/forms/projectsAndMisc.json). ----
  form: {
    titles: {
      edit: 'Hariri Sasisho la Mradi',
      new: 'Sasisho Jipya la Mradi',
    },
    buttons: {
      cancel: 'Ghairi',
      next: 'Endelea >',
      submit: 'Wasilisha',
      returnAndAdd: 'Rudi na Ongeza',
      submitWithoutAdd: 'Wasilisha bila kuongeza',
    },
    dialogs: {
      unsavedChanges: 'Mabadiliko Hayajahifadhiwa',
      lastItemNotAdded: 'Kipengee cha mwisho hakijaongezwa kwenye orodha',
    },
  },

  // ---- Web dictionary.forms.projects.materialIssued (projectsAndMisc.json). ----
  materialIssued: {
    errors: {
      productRequired: 'Bidhaa inahitajika',
      quantityRequired: 'Kiasi kinahitajika',
      quantityPositive: 'Kiasi lazima kiwe chanya',
      exceedsBalance: 'Kiasi kinazidi salio lililopo',
      negativeBalance: 'Kiasi hiki kitasababisha salio hasi. Salio la sasa leo ni {balance}',
      wholeUnit: 'Bidhaa hii huuzwa kwa vipimo kamili — idadi haiwezi kuwa sehemu',
    },
    labels: {
      availableBalance: 'Salio Lililopo',
      quantity: 'Kiasi',
      remarks: 'Maoni',
      product: 'Chagua Bidhaa',
      store: 'Stoo',
    },
    buttons: {
      done: 'Imekamilika',
      add: 'Ongeza',
    },
  },

  // ---- The description editor toolbar and its link prompt. ----
  editor: {
    toolbar: 'Upangaji wa maandishi',
    undo: 'Tendua',
    redo: 'Rudia',
    bold: 'Herufi nzito',
    italic: 'Herufi za mlalo',
    underline: 'Pigia mstari',
    strikeThrough: 'Kata kwa mstari',
    numberedList: 'Orodha ya namba',
    bulletList: 'Orodha ya vitone',
    link: 'Kiungo',
    clearFormatting: 'Ondoa mpangilio',
    htmlMode: 'Hali ya HTML',
    styles: 'Mitindo',
    normal: 'Kawaida',
    header1: 'Kichwa 1',
    header2: 'Kichwa 2',
    code: 'Msimbo',
    url: 'URL',
    ok: 'Sawa',
    cancel: 'Ghairi',
  },
};

export default updates;
