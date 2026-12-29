// Project Management strings for the subcontracts tab: subcontracts, tasks and material issued (read as
// dictionary.projectManagement.subcontracts). Filled by S7. Keep keys aligned with
// src/i18n/sw/projectManagement/subcontracts.ts.
//
// Shared strings come from elsewhere: core.common (edit, delete, attachments, confirmDelete,
// cancel, submit, view), core.shared (exchangeRate, reference, commencementDate,
// completionDate) and the top-level tooltips.
const subcontracts = {
  // ---- Copied from web dictionary.projectManagement.subcontracts
  // (src/dictionaries/en/projectManagement/projectsCore.json). ----
  tabs: {
    tasks: 'Tasks',
    certificates: 'Certificates',
    materialUsed: 'Material Used',
  },
  confirmDeleteText: 'Are you sure you want to delete this Sub Contract?',

  // ---- Copied from web dictionary.forms.projects.subcontracts
  // (src/dictionaries/en/forms/projectsAndMisc.json): the subcontract form. ----
  form: {
    errors: {
      subcontractorRequired: 'Sub Contractor Name is required',
    },
    titles: {
      edit: 'Edit: {no}',
      new: 'New Sub Contract',
      addSubContractor: 'Add Sub Contractor',
    },
    labels: {
      subContractorName: 'Sub Contractor Name',
      storeAssigned: 'Store Assigned (optional)',
      remarks: 'Remarks',
    },
  },

  // ---- Copied from web dictionary.projectManagement.subcontractTasks: the Tasks sub-tab and
  // the subcontract task form. ----
  subcontractTasks: {
    noDates: 'No start/end dates set — execution progress only.',
    execOnTrack: 'Execution is on track with time elapsed.',
    execLagging: 'Execution is lagging behind time elapsed. Monitor closely.',
    execBehind: 'Execution is significantly behind schedule.',
    progressStatus: 'Progress status.',
    execution: 'Execution:',
    timeElapsed: 'Time Elapsed:',
    timeNotSet: 'Time: Not Set',
    notSet: 'Not Set',
    quantity: 'Quantity:',
    executed: 'Executed:',
    remaining: 'Remaining:',
    rate: 'Rate:',
    amount: 'Amount:',
    weight: '{percent}% Weight',
    noTasksFound: 'No Subcontract Tasks Found',
    confirmDeleteText: 'Are you sure you want to delete this Task?',
    rateRequired: 'Rate is required',
    expenseLedgerRequired: 'Expense Ledger is required',
    projectTaskRequired: 'Project Task is required',
    taskAlreadyInSubcontract: 'This Task is already in Subcontract',
    quantityRequired: 'Quantity is required',
    quantityExceeds: 'Quantity should not exceed Project Task Quantity. {remaining} remaining.',
    editTitle: 'Edit SubContract Task',
    newTitle: 'New Subcontract Task',
    projectTask: 'Project Task',
    expense: 'Expense',
    quantityLabel: 'Quantity',
    rateLabel: 'Rate',
    startDate: 'Start Date',
    endDate: 'End Date',
    remarks: 'Remarks',
  },

  // ---- Copied from web dictionary.projectManagement.materialIssued: the Material Used sub-tab
  // and the material issued document (on screen and PDF). ----
  materialIssued: {
    aggregated: 'Aggregated',
    filterByTasks: 'Filter by tasks',
    task: 'Task {id}',
    subcontractMaterialsIssued: 'SUBCONTRACT MATERIALS ISSUED',
    issueNo: 'Issue No',
    issueDate: 'Issue Date',
    project: 'Project',
    reference: 'Reference',
    subcontractNo: 'Subcontract No',
    subcontractorName: 'Subcontractor Name',
    materialsUsedUpper: 'MATERIALS USED',
    material: 'Material',
    unit: 'Unit',
    quantity: 'Quantity',
    noMaterialsRecorded: 'No materials used recorded',
    totalMaterials: 'Total Materials',
    subcontractorDetails: 'Subcontractor Details',
    projectInformation: 'Project Information',
    subcontractMaterialUsed: 'Subcontract Material Used',
    remarks: 'Remarks',
    issuedBy: 'Issued By:',
    receivedBy: 'Received By:',
    signature: 'Signature',
  },
};

export default subcontracts;
