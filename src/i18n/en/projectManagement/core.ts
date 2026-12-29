// Project Management strings shared by the whole module (read as
// dictionary.projectManagement.core): the pages, the profile shell, approvals, document filters,
// the shared form strings and the project / category / users pieces. Keep keys aligned with
// src/i18n/sw/projectManagement/core.ts.
const core = {
  // ---- Copied from web dictionary.projectManagement
  // (src/dictionaries/en/projectManagement/projectsCore.json). ----
  common: {
    edit: 'Edit',
    delete: 'Delete',
    attachments: 'Attachments',
    confirmDelete: 'Confirm Delete',
    cancel: 'Cancel',
    save: 'Save',
    submit: 'Submit',
    view: 'View',
  },
  projects: {
    moduleName: 'Project Management',
    title: 'Projects',
    deleteSuccess: 'Project deleted successfully',
    deleteFailed: 'Failed to delete project',
    delete: 'Delete',
    confirmDeletionTitle: 'Confirm Project Deletion',
    confirmDeletionText: 'Are you sure you want to delete this project?',
    project: 'Project',
  },
  profile: {
    tabs: {
      dashboard: 'Dashboard',
      deliverables: 'Deliverables',
      wbs: 'WBS',
      budgets: 'Budgets',
      updates: 'Updates',
      subcontracts: 'Subcontracts',
      claims: 'Claims',
      users: 'Users',
      stores: 'Stores',
      attachments: 'Attachments',
    },
    project: 'Project',
    deliverable: 'Deliverable',
    loadingDeliverables: 'Loading deliverables...',
    noStoresLinked: 'No stores linked to this project.',
    noStoresMatch: 'No stores match your search.',
  },
  projectUsers: {
    detachSuccess: 'User detached successfully',
    errorOccurred: 'Error occurred',
    detachUser: 'Detach User',
    detachConfirmPrefix: 'Are you sure you want to detach ',
    detachConfirmSuffix: ' from this project?',
    detaching: 'Detaching...',
    detach: 'Detach',
    notAvailable: 'N/A',
  },
  projectCategories: {
    projectCategory: 'Project Category',
    title: 'Project Categories',
    deleteFailed: 'Failed to delete project category',
    confirmDeletionTitle: 'Confirm Project Category Deletion',
    confirmDeletionText: 'Are you sure you want to delete this project category?',
  },
  approvals: {
    approvalHistory: 'Approval History',
    level: 'Level',
    decision: 'Decision',
    remarks: 'Remarks',
    date: 'Date',
    by: 'By',
    superseded: '{status} (superseded)',
    status: {
      approved: 'Approved',
      'on hold': 'On hold',
      rejected: 'Rejected',
      returned: 'Returned',
    },
  },
  reports: {
    title: 'Project Management Reports',
    projectStatusReport: 'Project Status Report',
  },
  documentFilters: {
    filterDates: 'Filter by dates',
    hideDates: 'Hide date filters',
    from: 'From',
    to: 'To',
    clearFilters: 'Clear Filters',
    status: 'Status',
    costCenters: 'Cost Centers',
    // Mobile: the date fields' clear button.
    clearDate: 'Clear date',
    statuses: {
      draft: 'Draft',
      in_review: 'In Review',
      returned: 'Returned',
      rejected: 'Rejected',
      approved: 'Approved',
      invoiced: 'Invoiced',
    },
  },
  approvedClaims: {
    title: 'Project Payment Claims',
    draftPending: 'Draft / Pending',
  },
  approvedCertificates: {
    title: 'Subcontract Certificates',
    draftPending: 'Draft / Pending',
  },
  projectStatusReport: {
    columns: {
      sn: 'S/N',
      project: 'Project',
      client: 'Client',
      category: 'Category',
      contract_value: 'Contract Value',
      site_implementation_percentage: 'Site Impl. %',
      time_elapsed_percentage: 'Time Elapsed %',
      progressive_revenue: 'Progressive Revenue',
      billed_revenue: 'Billed Revenue',
      unbilled_revenue: 'Unbilled Revenue (WIP)',
      received_payments: 'Received Payments',
      certified_pending_payment: 'Certified Pending Payment',
      outstanding_liabilities: 'Outstanding Liabilities',
    },
    title: 'Project Status Report',
    asAt: 'As at',
    asAtColon: 'As at: {date}',
    loadFailed: 'Failed to load the Project Status Report.',
    noProjects: 'No projects found.',
    total: 'TOTAL',
    printedBy: 'Printed By',
    printedOn: 'Printed On',
  },

  // ---- Copied from web dictionary.forms (src/dictionaries/en/forms/projectsAndMisc.json). ----
  // forms.projects.shared: the strings every Project Management form shares.
  shared: {
    weightGreaterThanZero: 'Weight Percentage must be greater than 0',
    weightValidNumber: 'Weight Percentage must be a valid number',
    weightMax: 'Weight Percentage must be less than or equal to 100',
    totalExceeds: 'Total percentage should not exceed 100%. You currently have {total}% allocated.',
    resolveErrors: 'Please resolve the errors before submitting.',
    atTheBeginning: 'At the beginning',
    afterName: 'After - {name}',
    cancel: 'Cancel',
    submit: 'Submit',
    name: 'Name',
    code: 'Code',
    description: 'Description',
    position: 'Position',
    weightedPercentage: 'Weighted Percentage',
    quantity: 'Quantity',
    amount: 'Amount',
    exchangeRate: 'Exchange Rate',
    contractRate: 'Contract Rate',
    measurementUnit: 'Measurement Unit',
    reference: 'Reference',
    commencementDate: 'Commencement Date',
    completionDate: 'Completion Date',
    startDate: 'Start Date',
    endDate: 'End Date',
    startDateRequired: 'Start Date is required',
    endDateRequired: 'End Date is required',
    quantityRequired: 'Quantity is required',
    unitRequired: 'Measurement Unit is required',
    wholeUnit: 'This unit is whole-units-only — quantity cannot be a fraction',
    done: 'Done',
    add: 'Add',
    rate: 'Rate',
    remarks: 'Remarks',
    deductionSign: 'Deduction (-)',
    additionSign: 'Addition (+)',
    // forms.projects.deliverables.labels.after: the deliverable position options.
    afterDescription: 'After: {description}',
    // forms.projects.tasks.errors.totalExceedsActivity: the task weight check.
    totalExceedsActivity:
      'Total percentage should not exceed 100%. You currently have {total}% allocated for this Activity.',
  },
  // forms.projects.form: the project form.
  projectForm: {
    titles: {
      edit: 'Edit: {name}',
      new: 'New Project',
    },
    labels: {
      projectName: 'Project Name',
      projectCategory: 'Project Category',
      client: 'Client',
      reference: 'Reference',
      commencementDate: 'Commencement Date',
      completionDate: 'Completion Date',
      inventoryStores: 'Inventory Store(s)',
      description: 'Description',
    },
    buttons: {
      cancel: 'Cancel',
      submit: 'Submit',
    },
    errors: {
      nameRequired: 'Project Name is required',
      nameType: 'Enter your Project Name',
      categoryRequired: 'Project Category is required',
    },
  },
  // forms.projects.projectUsers: the attach users form.
  projectUsersForm: {
    titles: {
      attachUsers: 'Attach Users',
    },
    labels: {
      selectUsers: 'Select Users',
    },
    buttons: {
      cancel: 'Cancel',
      attach: 'Attach',
    },
    messages: {
      attached: 'Users attached successfully',
      failed: 'Operation failed',
    },
  },
  // forms.projectCategories: the project category form.
  projectCategoryForm: {
    errors: {
      nameRequired: 'Category name is required',
    },
    messages: {
      success: 'Success',
    },
    titles: {
      new: 'New Category Form',
      edit: 'Edit {name}',
    },
    labels: {
      categoryName: 'Category Name',
      description: 'Description',
    },
    buttons: {
      cancel: 'Cancel',
      submit: 'Submit',
    },
  },

  // ---- Mobile: web hardcodes these in English. ----
  // sharedComponents/OperationSelector.jsx.
  operationSelector: {
    add: 'Add (+)',
    deduct: 'Deduct (-)',
    operator: 'Operator',
  },
  // InvoiceLinkChip: the fallback label and the "open" hint (web tooltip).
  invoiceLink: {
    invoiced: 'Invoiced',
    openDocument: '{tooltip} - open {documentNo}',
  },
};

export default core;
