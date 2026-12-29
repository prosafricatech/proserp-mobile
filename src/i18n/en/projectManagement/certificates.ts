// Project Management strings for subcontract certificates: the subcontract tab and the org-wide list (read as
// dictionary.projectManagement.certificates). Filled by S8. Keep keys aligned with
// src/i18n/sw/projectManagement/certificates.ts.
const certificates = {
  // ---- Copied from web dictionary.projectManagement.certificates
  // (src/dictionaries/en/projectManagement/projectsCore.json). ----
  approvalRecorded: 'Certificate approval recorded',
  somethingWentWrong: 'Something went wrong',
  remarksRequired: 'Remarks are required',
  pendingLevelNotFound: 'Pending approval level not found',
  changeMyDecision: 'Change My Decision',
  certificateApproval: 'Certificate Approval',
  onlyRoleCanApprove:
    'Only a {role} can approve or hold this certificate at this stage. You can still send it back to the requester for correction.',
  notOpenForDecision:
    "This certificate isn't open for a new Approve/Hold/Reject decision right now - the only action available is sending it back to the requester for correction.",
  approvalDateTime: 'Approval Date & Time',
  remarks: 'Remarks',
  return: 'Return',
  hold: 'Hold',
  approve: 'Approve',
  draftPending: 'Draft / Pending',
  draft: 'Draft',
  invoiced: 'Invoiced',
  invoiceFailed: 'Failed to create invoice',
  createSupplierBill: 'Create Supplier Bill',
  invoiceNotice:
    "This will post {certificateNo} to the subcontractor's account as a real bill and it can no longer be edited directly.",
  billDueDate: 'Bill Due Date',
  supplierReference: 'Supplier Reference',
  createInvoice: 'Create Invoice',
  decisionRemoved: 'Your decision was removed',
  undoMyDecision: 'Undo My Decision',
  undoConfirm:
    'This removes your latest decision so the certificate goes back to where it stood before it. Continue?',
  withCertifiedItems: 'With Certified Items',
  certificate: 'Certificate',
  deleteSuccess: 'Certificate deleted successfully',
  deleteFailed: 'Failed to delete certificate',
  withdrawFailed: 'Failed to withdraw',
  createInvoiceTitle: 'Create Invoice',
  createInvoiceConfirm:
    'This will post the Certificate to the subcontractor’s account and it can no longer be edited. Continue?',
  withdrawTitle: 'Withdraw Certificate',
  withdrawConfirm:
    'This takes the certificate out of the approval queue so you can correct it. You will need to edit and resubmit it for approval. Continue?',
  confirmDeleteText: 'Are you sure you want to delete this certificate?',

  // ---- Copied from web dictionary.forms.projects (src/dictionaries/en/forms/projectsAndMisc.json). ----
  // forms.projects.certificates: the certificate form.
  form: {
    errors: {
      remarksRequired: 'Remarks is required',
      dateRequired: 'Certificate date is required',
      atLeastOneTask: 'You must add at least one Certified Task',
    },
    messages: {
      created: 'Certificate created',
      updated: 'Certificate updated',
      postsToBill:
        'This will post straight to a Supplier Bill — fill in its due date and any reference now.',
      lastItemNotAdded: 'The last item has not been added to the list.',
    },
    titles: {
      edit: 'Edit {no}',
      new: 'New Certificate Form',
      unsavedChanges: 'Unsaved Changes',
    },
    labels: {
      certificateDate: 'Certificate Date',
      remarks: 'Remarks',
      billDueDate: 'Bill Due Date',
      supplierReference: 'Supplier Reference',
      summary: 'Summary',
      grossAmount: 'Gross Amount:',
      netAdjustments: 'Net Adjustments:',
      subtotal: 'Subtotal:',
      vat: 'VAT ({percentage}%):',
      grandTotal: 'Grand Total:',
    },
    tabs: {
      certifiedTasks: 'Certified Tasks',
      adjustments: 'Adjustments',
    },
    buttons: {
      cancel: 'Cancel',
      addAndSubmit: 'Add & Submit',
      submitWithoutAdding: 'Submit Without Adding',
      previous: 'Previous',
      next: 'Next',
      updateCertificate: 'Update Certificate',
      submitCertificate: 'Submit Certificate',
    },
  },
  // forms.projects.certifiedTasks: a certified task line.
  certifiedTasks: {
    errors: {
      taskRequired: 'Project Task is required',
      quantityRequired: 'Quantity is required',
      quantityPositive: 'Quantity must be positive',
      quantityValid: 'Valid quantity is required',
      exceedsUncertified: 'Certified Quantity cannot exceed un-certified ({quantity})',
      exceedsExecuted: 'Certified Quantity cannot exceed executed quantity ({quantity})',
    },
    labels: {
      projectTask: 'Project Task',
      certifiedQuantity: 'Certified Quantity',
      rate: 'Rate',
      remarks: 'Remarks',
    },
  },
  // forms.projects.certifiedAdjustments: an adjustment line.
  certifiedAdjustments: {
    errors: {
      typeRequired: 'Type is required',
      descriptionRequired: 'Description is required',
      amountRequired: 'Amount is required',
      amountPositive: 'Amount must be positive',
      amountValid: 'Valid amount is required',
      ledgerRequired: 'Complement Ledger is required',
    },
    labels: {
      amountMode: 'Amount',
      percentageMode: '% of Gross',
      percentage: 'Percentage of Gross (%)',
      percentageMax: 'Percentage cannot exceed 100',
      type: 'Type',
      complementLedger: 'Complement Ledger',
      amount: 'Amount',
      description: 'Description',
    },
  },

  // ---- Mobile ----
  mobile: {
    // Web's confirm dialogs (Create Invoice, Withdraw, Delete, Undo) answer Yes / No.
    yes: 'Yes',
  },
};

export default certificates;
