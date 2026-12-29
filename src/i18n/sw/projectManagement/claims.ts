import type en from '../../en/projectManagement/claims';

// Swahili for dictionary.projectManagement.claims; typed against the English file. Copied from
// web src/dictionaries/sw/projectManagement/wbsBudgetsClaims.json and
// src/dictionaries/sw/forms/projectsAndMisc.json.
const claims: typeof en = {
  common: {
    close: 'Funga',
    cancel: 'Ghairi',
    somethingWentWrong: 'Hitilafu imetokea',
  },
  list: {
    invoicedOn: 'Imetolewa ankara tarehe {date}',
    invoiced: 'Imetolewa Ankara',
    draft: 'Rasimu',
    fromDate: 'Kuanzia Tarehe',
    toDate: 'Hadi Tarehe',
  },
  actions: {
    decisionRemoved: 'Uamuzi wako umeondolewa',
    undoTitle: 'Tendua Uamuzi Wangu',
    undoText:
      'Hii itaondoa uamuzi wako wa hivi karibuni ili madai yarudi yalipokuwa kabla yake. Endelea?',
    createInvoiceTitle: 'Unda Ankara ya Mteja',
    createInvoiceText: 'Hii itatuma Cheti kwa mteja na hakitaweza tena kuhaririwa. Endelea?',
    withdrawTitle: 'Ondoa Madai',
    withdrawText:
      'Hii itaondoa madai kwenye foleni ya kuidhinishwa ili uweze kuyarekebisha. Utahitaji kuyahariri na kuyawasilisha tena ili yaidhinishwe. Endelea?',
    confirmDelete: 'Thibitisha Kufuta',
    confirmDeleteText: 'Una uhakika unataka kufuta Madai haya?',
    deleteFailed: 'Kufuta kumeshindikana',
    withdrawFailed: 'Imeshindwa kuondoa',
    invoiceFailed: 'Imeshindwa kuunda ankara',
  },
  invoice: {
    title: 'Unda Ankara ya Mteja',
    notice:
      'Hii itatuma {claimNo} kwa mteja kama ankara halisi na haitaweza tena kuhaririwa moja kwa moja.',
    dueDate: 'Tarehe ya Mwisho ya Ankara',
    customerReference: 'Kumbukumbu ya Mteja',
    termsAndInstructions: 'Masharti na Maelekezo',
    createInvoice: 'Unda Ankara',
  },
  approval: {
    changeMyDecision: 'Badilisha Uamuzi Wangu',
    claimApproval: 'Uidhinishaji wa Madai',
    recorded: 'Uidhinishaji wa madai umerekodiwa',
    remarksRequired: 'Maelezo ya ziada yanahitajika',
    levelNotFound: 'Ngazi ya uidhinishaji inayosubiri haijapatikana',
    onlyRoleCanApprove:
      'Ni {role} pekee anayeweza kuidhinisha au kusitisha madai haya katika hatua hii. Bado unaweza kuyarudisha kwa muombaji kwa marekebisho.',
    notOpen:
      'Madai haya hayako wazi kwa uamuzi mpya wa Idhinisha/Sitisha/Kataa kwa sasa - kitendo pekee kinachopatikana ni kuyarudisha kwa muombaji kwa marekebisho.',
    dateTime: 'Tarehe na Muda wa Uidhinishaji',
    remarks: 'Maelezo ya Ziada',
    return: 'Rudisha',
    hold: 'Sitisha',
    approve: 'Idhinisha',
  },

  form: {
    errors: {
      remarksRequired: 'Maoni yanahitajika',
      claimDateRequired: 'Tarehe ya dai inahitajika',
      currencyRequired: 'Sarafu inahitajika',
      invalidCurrency: 'Sarafu si sahihi',
      atLeastOneDeliverable: 'Lazima uongeze angalau kinachotolewa kimoja kilichothibitishwa',
    },
    messages: {
      created: 'Dai limeundwa kwa mafanikio',
      updated: 'Dai limesasishwa kwa mafanikio',
      postsToInvoice:
        'Hii itachapishwa moja kwa moja kwenye Ankara ya Mteja — jaza tarehe yake ya mwisho wa malipo na rejea/masharti yoyote sasa.',
      lastItemNotSaved: 'Kipengee cha mwisho kilichoongezwa bado hakijahifadhiwa kwenye orodha.',
    },
    titles: {
      edit: 'Hariri {no}',
      new: 'Dai Jipya',
      unsavedChanges: 'Mabadiliko Hayajahifadhiwa',
    },
    labels: {
      claimDate: 'Tarehe ya Dai',
      remarks: 'Maoni',
      invoiceDueDate: 'Tarehe ya Mwisho wa Malipo ya Ankara',
      customerReference: 'Rejea ya Mteja',
      termsAndInstructions: 'Masharti na Maelekezo',
      summary: 'Muhtasari',
      grossAmount: 'Kiasi Jumla:',
      netAdjustments: 'Marekebisho Halisi:',
      subtotal: 'Jumla Ndogo:',
      vat: 'VAT ({percentage}%):',
      grandTotal: 'Jumla Kuu:',
    },
    tabs: {
      claimedDeliverables: 'Vinavyotolewa Vilivyodaiwa',
      adjustments: 'Marekebisho',
    },
    buttons: {
      cancel: 'Ghairi',
      addItemAndSubmit: 'Ongeza Kipengee na Wasilisha',
      submitWithoutAdding: 'Wasilisha Bila Kuongeza',
      next: 'Endelea',
      updateClaim: 'Sasisha Dai',
      createClaim: 'Unda Dai',
    },
  },
  claimedDeliverables: {
    errors: {
      deliverableRequired: 'Kinachotolewa kinahitajika',
      revenueLedgerRequired: 'Leja ya Mapato inahitajika',
      quantityRequired: 'Kiasi kinahitajika',
      quantityPositive: 'Kiasi lazima kiwe chanya',
      quantityValid: 'Kiasi halali kinahitajika',
    },
    labels: {
      deliverable: 'Kinachotolewa',
      revenueLedger: 'Leja ya Mapato',
      certifiedQuantity: 'Kiasi Kilichothibitishwa',
      rate: 'Kiwango',
      amount: 'Kiasi',
      remarks: 'Maoni',
    },
    tooltips: {
      quantityRate: 'Kiasi: {quantity} {unit}\nKiwango: {rate}',
      lineTotal: 'Jumla ya Mstari ({quantity} × {rate}{vat})',
      vatSuffix: ' × {percentage}% VAT',
    },
  },
  claimAdjustments: {
    errors: {
      typeRequired: 'Aina inahitajika',
      descriptionRequired: 'Maelezo yanahitajika',
      amountRequired: 'Kiasi kinahitajika',
      amountPositive: 'Kiasi lazima kiwe kikubwa kuliko 0',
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

  mobile: {
    currency: 'Sarafu',
    yes: 'Ndiyo',
  },
};

export default claims;
