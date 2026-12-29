import type en from '../../en/projectManagement/certificates';

// Swahili for dictionary.projectManagement.certificates; typed against the English file.
const certificates: typeof en = {
  // ---- Web dictionary.projectManagement.certificates
  // (src/dictionaries/sw/projectManagement/projectsCore.json). ----
  approvalRecorded: 'Idhini ya cheti imerekodiwa',
  somethingWentWrong: 'Hitilafu imetokea',
  remarksRequired: 'Maoni yanahitajika',
  pendingLevelNotFound: 'Ngazi ya idhini inayosubiri haijapatikana',
  changeMyDecision: 'Badilisha Uamuzi Wangu',
  certificateApproval: 'Idhini ya Cheti',
  onlyRoleCanApprove:
    '{role} pekee ndiye anayeweza kuidhinisha au kusimamisha cheti hiki katika hatua hii. Bado unaweza kukirudisha kwa mwombaji kwa marekebisho.',
  notOpenForDecision:
    'Cheti hiki hakiko wazi kwa uamuzi mpya wa Kuidhinisha/Kusimamisha/Kukataa kwa sasa - kitendo pekee kinachopatikana ni kukirudisha kwa mwombaji kwa marekebisho.',
  approvalDateTime: 'Tarehe na Muda wa Idhini',
  remarks: 'Maoni',
  return: 'Rudisha',
  hold: 'Simamisha',
  approve: 'Idhinisha',
  draftPending: 'Rasimu / Inasubiri',
  draft: 'Rasimu',
  invoiced: 'Imeshawekewa Ankara',
  invoiceFailed: 'Imeshindwa kuunda ankara',
  createSupplierBill: 'Unda Bili ya Msambazaji',
  invoiceNotice:
    'Hii itaweka {certificateNo} kwenye akaunti ya mkandarasi mdogo kama bili halisi na haitaweza tena kuhaririwa moja kwa moja.',
  billDueDate: 'Tarehe ya Kulipa Bili',
  supplierReference: 'Rejea ya Msambazaji',
  createInvoice: 'Unda Ankara',
  decisionRemoved: 'Uamuzi wako umeondolewa',
  undoMyDecision: 'Tengua Uamuzi Wangu',
  undoConfirm:
    'Hii inaondoa uamuzi wako wa mwisho ili cheti kirudi kilipokuwa kabla yake. Endelea?',
  withCertifiedItems: 'Pamoja na Vipengee Vilivyothibitishwa',
  certificate: 'Cheti',
  deleteSuccess: 'Cheti kimefutwa kwa mafanikio',
  deleteFailed: 'Imeshindwa kufuta cheti',
  withdrawFailed: 'Imeshindwa kuondoa',
  createInvoiceTitle: 'Unda Ankara',
  createInvoiceConfirm:
    'Hii itaweka Cheti kwenye akaunti ya mkandarasi mdogo na hakitaweza tena kuhaririwa. Endelea?',
  withdrawTitle: 'Ondoa Cheti',
  withdrawConfirm:
    'Hii inaondoa cheti kwenye foleni ya idhini ili uweze kukirekebisha. Utahitaji kukihariri na kukiwasilisha tena kwa idhini. Endelea?',
  confirmDeleteText: 'Una uhakika unataka kufuta cheti hiki?',

  // ---- Web dictionary.forms.projects (src/dictionaries/sw/forms/projectsAndMisc.json). ----
  form: {
    errors: {
      remarksRequired: 'Maoni yanahitajika',
      dateRequired: 'Tarehe ya cheti inahitajika',
      atLeastOneTask: 'Lazima uongeze angalau Kazi moja Iliyothibitishwa',
    },
    messages: {
      created: 'Cheti kimeundwa',
      updated: 'Cheti kimesasishwa',
      postsToBill:
        'Hii itachapishwa moja kwa moja kwenye Ankara ya Msambazaji — jaza tarehe yake ya mwisho wa malipo na rejea yoyote sasa.',
      lastItemNotAdded: 'Kipengee cha mwisho hakijaongezwa kwenye orodha.',
    },
    titles: {
      edit: 'Hariri {no}',
      new: 'Fomu ya Cheti Kipya',
      unsavedChanges: 'Mabadiliko Hayajahifadhiwa',
    },
    labels: {
      certificateDate: 'Tarehe ya Cheti',
      remarks: 'Maoni',
      billDueDate: 'Tarehe ya Mwisho wa Malipo ya Ankara',
      supplierReference: 'Rejea ya Msambazaji',
      summary: 'Muhtasari',
      grossAmount: 'Kiasi Jumla:',
      netAdjustments: 'Marekebisho Halisi:',
      subtotal: 'Jumla Ndogo:',
      vat: 'VAT ({percentage}%):',
      grandTotal: 'Jumla Kuu:',
    },
    tabs: {
      certifiedTasks: 'Kazi Zilizothibitishwa',
      adjustments: 'Marekebisho',
    },
    buttons: {
      cancel: 'Ghairi',
      addAndSubmit: 'Ongeza na Wasilisha',
      submitWithoutAdding: 'Wasilisha Bila Kuongeza',
      previous: 'Iliyotangulia',
      next: 'Endelea',
      updateCertificate: 'Sasisha Cheti',
      submitCertificate: 'Wasilisha Cheti',
    },
  },
  certifiedTasks: {
    errors: {
      taskRequired: 'Kazi ya Mradi inahitajika',
      quantityRequired: 'Kiasi kinahitajika',
      quantityPositive: 'Kiasi lazima kiwe chanya',
      quantityValid: 'Kiasi halali kinahitajika',
      exceedsUncertified:
        'Kiasi Kilichothibitishwa hakiwezi kuzidi kisichothibitishwa ({quantity})',
      exceedsExecuted:
        'Kiasi Kilichothibitishwa hakiwezi kuzidi kiasi kilichotekelezwa ({quantity})',
    },
    labels: {
      projectTask: 'Kazi ya Mradi',
      certifiedQuantity: 'Kiasi Kilichothibitishwa',
      rate: 'Kiwango',
      remarks: 'Maoni',
    },
  },
  certifiedAdjustments: {
    errors: {
      typeRequired: 'Aina inahitajika',
      descriptionRequired: 'Maelezo yanahitajika',
      amountRequired: 'Kiasi kinahitajika',
      amountPositive: 'Kiasi lazima kiwe chanya',
      amountValid: 'Kiasi halali kinahitajika',
      ledgerRequired: 'Leja Linganishi inahitajika',
    },
    labels: {
      amountMode: 'Kiasi',
      percentageMode: '% ya Jumla',
      percentage: 'Asilimia ya Jumla (%)',
      percentageMax: 'Asilimia haiwezi kuzidi 100',
      type: 'Aina',
      complementLedger: 'Leja Linganishi',
      amount: 'Kiasi',
      description: 'Maelezo',
    },
  },

  // ---- Mobile ----
  mobile: {
    yes: 'Ndiyo',
  },
};

export default certificates;
