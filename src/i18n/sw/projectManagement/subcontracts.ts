import type en from '../../en/projectManagement/subcontracts';

// Swahili for dictionary.projectManagement.subcontracts; typed against the English file.
// Copied from web src/dictionaries/sw (projectManagement/projectsCore.json and
// forms/projectsAndMisc.json).
const subcontracts: typeof en = {
  tabs: {
    tasks: 'Kazi',
    certificates: 'Vyeti',
    materialUsed: 'Vifaa Vilivyotumika',
  },
  confirmDeleteText: 'Una uhakika unataka kufuta Mkataba Mdogo huu?',

  form: {
    errors: {
      subcontractorRequired: 'Jina la Mkandarasi Mdogo linahitajika',
    },
    titles: {
      edit: 'Hariri: {no}',
      new: 'Mkataba Mdogo Mpya',
      addSubContractor: 'Ongeza Mkandarasi Mdogo',
    },
    labels: {
      subContractorName: 'Jina la Mkandarasi Mdogo',
      storeAssigned: 'Stoo Iliyopangiwa (si lazima)',
      remarks: 'Maoni',
    },
  },

  subcontractTasks: {
    noDates: 'Hakuna tarehe za kuanza/kumaliza zilizowekwa — maendeleo ya utekelezaji pekee.',
    execOnTrack: 'Utekelezaji uko sawa na muda uliopita.',
    execLagging: 'Utekelezaji uko nyuma ya muda uliopita. Fuatilia kwa karibu.',
    execBehind: 'Utekelezaji uko nyuma sana ya ratiba.',
    progressStatus: 'Hali ya maendeleo.',
    execution: 'Utekelezaji:',
    timeElapsed: 'Muda Uliopita:',
    timeNotSet: 'Muda: Haujawekwa',
    notSet: 'Haijawekwa',
    quantity: 'Kiasi:',
    executed: 'Kilichotekelezwa:',
    remaining: 'Kilichobaki:',
    rate: 'Kiwango:',
    amount: 'Kiasi:',
    weight: 'Uzito {percent}%',
    noTasksFound: 'Hakuna Kazi za Mkataba Mdogo Zilizopatikana',
    confirmDeleteText: 'Una uhakika unataka kufuta Kazi hii?',
    rateRequired: 'Kiwango kinahitajika',
    expenseLedgerRequired: 'Leja ya Gharama inahitajika',
    projectTaskRequired: 'Kazi ya Mradi inahitajika',
    taskAlreadyInSubcontract: 'Kazi hii tayari ipo kwenye Mkataba Mdogo',
    quantityRequired: 'Kiasi kinahitajika',
    quantityExceeds: 'Kiasi hakipaswi kuzidi Kiasi cha Kazi ya Mradi. {remaining} kimebaki.',
    editTitle: 'Hariri Kazi ya Mkataba Mdogo',
    newTitle: 'Kazi Mpya ya Mkataba Mdogo',
    projectTask: 'Kazi ya Mradi',
    expense: 'Gharama',
    quantityLabel: 'Kiasi',
    rateLabel: 'Kiwango',
    startDate: 'Tarehe ya Kuanza',
    endDate: 'Tarehe ya Kumaliza',
    remarks: 'Maoni',
  },

  materialIssued: {
    aggregated: 'Iliyojumuishwa',
    filterByTasks: 'Chuja kwa kazi',
    task: 'Kazi {id}',
    subcontractMaterialsIssued: 'VIFAA VILIVYOTOLEWA KWA MKATABA MDOGO',
    issueNo: 'Namba ya Utoaji',
    issueDate: 'Tarehe ya Utoaji',
    project: 'Mradi',
    reference: 'Rejea',
    subcontractNo: 'Namba ya Mkataba Mdogo',
    subcontractorName: 'Jina la Mkandarasi Mdogo',
    materialsUsedUpper: 'VIFAA VILIVYOTUMIKA',
    material: 'Kifaa',
    unit: 'Kipimo',
    quantity: 'Kiasi',
    noMaterialsRecorded: 'Hakuna vifaa vilivyotumika vilivyorekodiwa',
    totalMaterials: 'Jumla ya Vifaa',
    subcontractorDetails: 'Maelezo ya Mkandarasi Mdogo',
    projectInformation: 'Taarifa za Mradi',
    subcontractMaterialUsed: 'Vifaa Vilivyotumika vya Mkataba Mdogo',
    remarks: 'Maoni',
    issuedBy: 'Imetolewa Na:',
    receivedBy: 'Imepokelewa Na:',
    signature: 'Sahihi',
  },
};

export default subcontracts;
