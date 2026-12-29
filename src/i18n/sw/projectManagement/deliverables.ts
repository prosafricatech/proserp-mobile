import type en from '../../en/projectManagement/deliverables';

// Swahili for dictionary.projectManagement.deliverables; typed against the English file.
const deliverables: typeof en = {
  // ---- Copied from web dictionary.projectManagement.deliverables
  // (src/dictionaries/sw/projectManagement/wbsBudgetsClaims.json). ----
  title: 'Vinavyotolewa',
  tasks: 'Kazi',
  summary: 'Muhtasari',
  edit: 'Hariri',
  delete: 'Futa',
  confirmDelete: 'Thibitisha Kufuta',
  confirmDeleteText: 'Una uhakika unataka kufuta Kinachotolewa hiki?',
  confirmDeleteGroupText: 'Una uhakika unataka kufuta Kundi hili la Vinavyotolewa?',
  failedToDelete: 'Imeshindwa kufuta',
  showingOf: 'Inaonyesha {shown} kati ya {total}',
  loadMore: 'Pakia vinavyotolewa zaidi',
  groupNotFound: 'Hakuna Kundi la Vinavyotolewa Lililopatikana',
  noTasks: 'Kinachotolewa hiki hakina Kazi inayochangia',
  execution: 'Utekelezaji',
  time: 'Muda',
  noData: 'Hakuna data ya kinachotolewa',
  certification: 'Uthibitisho',
  bulkImport: {
    title: 'Ingiza Vinavyotolewa kwa Wingi',
    intro:
      'Ingiza makundi ya vinavyotolewa na vipengee vyake vya {project} kwa kutumia Excel. Kupakua kiolezo tena baadaye pia husafirisha chochote kilichopo kwenye mradi huu kwa sasa.',
    downloadTemplate: 'Pakua Kiolezo',
    uploadExcel: 'Pakia Excel',
    gettingStarted: 'Kuanza',
    gettingStartedText:
      'Pakua kiolezo cha Excel hapa chini. Jaza safu moja kwa kila kundi la vinavyotolewa/kipengee kwa kufuata muundo ulio kwenye ukurasa wa Maelekezo. Ikiwa mradi huu tayari una vinavyotolewa, faili itakayopakuliwa itakuwa tayari imejazwa navyo.',
    templateName: 'Kiolezo cha Vinavyotolewa',
    templateDesc: 'Makundi, makundi madogo na vipengee vya vinavyotolewa katika ukurasa mmoja',
    downloading: 'Inapakua...',
    uploadInstructions: 'Maelekezo ya Kupakia',
    uploadInstructionsText:
      'Pakia faili ya Excel iliyojazwa. Makundi ambayo msimbo wake tayari upo yatatumika tena, na vinavyotolewa ambavyo maelezo yake tayari yapo kwenye kundi lake vitarukwa - hivyo kupakia tena faili iliyorekebishwa ni salama.',
    readyToUpload: 'Tayari kupakiwa',
    removeFile: 'Ondoa Faili',
    uploading: 'Inapakia...',
    uploadAndImport: 'Pakia na Ingiza',
    noFileSelected: 'Hakuna faili iliyochaguliwa',
    selectExcelFile: 'Chagua Faili ya Excel',
    importSummary: 'Muhtasari wa Uingizaji',
    imported: 'Vilivyoingizwa',
    skipped: 'Vilivyorukwa',
    errors: 'Makosa',
    totalProcessed: 'Jumla Iliyochakatwa',
    skippedRowsOne: 'Safu Zilizorukwa (safu {count})',
    skippedRowsMany: 'Safu Zilizorukwa (safu {count})',
    rowNo: 'Na. ya Safu',
    errorDescription: 'Maelezo ya Kosa',
    allImportedOne: 'Safu yote {count} imeingizwa kwa mafanikio!',
    allImportedMany: 'Safu zote {count} zimeingizwa kwa mafanikio!',
    importAnother: 'Ingiza Faili Nyingine',
    somethingWentWrong: 'Hitilafu imetokea',
    projectFallback: 'Mradi',
    templateDownloaded: 'Kiolezo kimepakuliwa kwa mafanikio',
    errorsFound: '{message}. Makosa {count} yamepatikana. Angalia maelezo hapa chini.',
    importedSuccess: 'Vinavyotolewa vimeingizwa kwa mafanikio',
    importedSkipped: '{message}. {imported} vimeingizwa, {skipped} vimerukwa.',
    nothingImported: 'Hakuna kilichoingizwa. Tafadhali angalia makosa hapa chini.',
  },

  // ---- Copied from web dictionary.forms.projects.deliverableGroups
  // (src/dictionaries/sw/forms/projectsAndMisc.json). ----
  groupForm: {
    errors: {
      nameRequired: 'Jina la kundi linahitajika',
    },
    titles: {
      edit: 'Hariri: {name}',
      new: 'Makundi Mapya ya Vinavyotolewa',
    },
  },

  // ---- Copied from web dictionary.forms.projects.deliverables. ----
  form: {
    errors: {
      descriptionRequired: 'Maelezo yanahitajika',
      unitRequired: 'Kipimo kinahitajika',
      quantityRequired: 'Kiasi kinahitajika',
      wholeUnit: 'Kipimo hiki ni cha vipimo kamili tu — kiasi hakiwezi kuwa sehemu',
      contractRateRequired: 'Kiwango cha mkataba kinahitajika mteja anapochaguliwa',
      contractRateNumber: 'Kiwango cha mkataba lazima kiwe namba',
    },
    titles: {
      edit: 'Hariri Kinachotolewa',
      add: 'Ongeza Kinachotolewa cha {name}',
    },
  },

  // ---- Mobile only. ----
  mobile: {
    expandGroup: 'Onyesha maelezo ya kundi',
    collapseGroup: 'Ficha maelezo ya kundi',
    expandDeliverable: 'Onyesha maelezo ya kinachotolewa',
    collapseDeliverable: 'Ficha maelezo ya kinachotolewa',
    groupSaved: 'Kundi la vinavyotolewa limehifadhiwa',
    groupDeleted: 'Kundi la vinavyotolewa limefutwa',
    deliverableSaved: 'Kinachotolewa kimehifadhiwa',
    deliverableDeleted: 'Kinachotolewa kimefutwa',
    saveFailed: 'Imeshindikana kuhifadhi mabadiliko',
    detailsLoadFailed: 'Imeshindikana kupakia maelezo ya kinachotolewa',
    clearPosition: 'Ondoa nafasi iliyochaguliwa',
    fileSize: 'KB {size}',
  },
};

export default deliverables;
