// Project Management strings for project payment claims: the project tab and the org-wide list (read as
// dictionary.projectManagement.claims). Filled by S6. Keep keys aligned with
// src/i18n/sw/projectManagement/claims.ts.
const claims = {
  // ---- Copied from web dictionary.projectManagement.claims
  // (src/dictionaries/en/projectManagement/wbsBudgetsClaims.json); its `doc` block belongs to the
  // claim document (the documents part). ----
  common: {
    close: 'Close',
    cancel: 'Cancel',
    somethingWentWrong: 'Something went wrong',
  },
  list: {
    invoicedOn: 'Invoiced on {date}',
    invoiced: 'Invoiced',
    draft: 'Draft',
    fromDate: 'From Date',
    toDate: 'To Date',
  },
  actions: {
    decisionRemoved: 'Your decision was removed',
    undoTitle: 'Undo My Decision',
    undoText:
      'This removes your latest decision so the claim goes back to where it stood before it. Continue?',
    createInvoiceTitle: 'Create Customer Invoice',
    createInvoiceText:
      'This will post the Certificate to the customer and it can no longer be edited. Continue?',
    withdrawTitle: 'Withdraw Claim',
    withdrawText:
      'This takes the claim out of the approval queue so you can correct it. You will need to edit and resubmit it for approval. Continue?',
    confirmDelete: 'Confirm Delete',
    confirmDeleteText: 'Are you sure you want to delete this Claim?',
    deleteFailed: 'Delete failed',
    withdrawFailed: 'Failed to withdraw',
    invoiceFailed: 'Failed to create invoice',
  },
  invoice: {
    title: 'Create Customer Invoice',
    notice:
      'This will post {claimNo} to the customer as a real invoice and it can no longer be edited directly.',
    dueDate: 'Invoice Due Date',
    customerReference: 'Customer Reference',
    termsAndInstructions: 'Terms and Instructions',
    createInvoice: 'Create Invoice',
  },
  approval: {
    changeMyDecision: 'Change My Decision',
    claimApproval: 'Claim Approval',
    recorded: 'Claim approval recorded',
    remarksRequired: 'Remarks are required',
    levelNotFound: 'Pending approval level not found',
    onlyRoleCanApprove:
      'Only a {role} can approve or hold this claim at this stage. You can still send it back to the requester for correction.',
    notOpen:
      "This claim isn't open for a new Approve/Hold/Reject decision right now - the only action available is sending it back to the requester for correction.",
    dateTime: 'Approval Date & Time',
    remarks: 'Remarks',
    return: 'Return',
    hold: 'Hold',
    approve: 'Approve',
  },

  // ---- Copied from web dictionary.forms.projects (src/dictionaries/en/forms/projectsAndMisc.json). ----
  // forms.projects.claims: the claim form.
  form: {
    errors: {
      remarksRequired: 'Remarks is required',
      claimDateRequired: 'Claim date is required',
      currencyRequired: 'Currency is required',
      invalidCurrency: 'Invalid currency',
      atLeastOneDeliverable: 'You must add at least one certified deliverable',
    },
    messages: {
      created: 'Claim created successfully',
      updated: 'Claim updated successfully',
      postsToInvoice:
        'This will post straight to a Customer Invoice — fill in its due date and any reference/terms now.',
      lastItemNotSaved: 'The last added item has not been saved to the list yet.',
    },
    titles: {
      edit: 'Edit {no}',
      new: 'New Claim',
      unsavedChanges: 'Unsaved Changes',
    },
    labels: {
      claimDate: 'Claim Date',
      remarks: 'Remarks',
      invoiceDueDate: 'Invoice Due Date',
      customerReference: 'Customer Reference',
      termsAndInstructions: 'Terms and Instructions',
      summary: 'Summary',
      grossAmount: 'Gross Amount:',
      netAdjustments: 'Net Adjustments:',
      subtotal: 'Subtotal:',
      vat: 'VAT ({percentage}%):',
      grandTotal: 'Grand Total:',
    },
    tabs: {
      claimedDeliverables: 'Claimed Deliverables',
      adjustments: 'Adjustments',
    },
    buttons: {
      cancel: 'Cancel',
      addItemAndSubmit: 'Add Item & Submit',
      submitWithoutAdding: 'Submit Without Adding',
      next: 'Next',
      updateClaim: 'Update Claim',
      createClaim: 'Create Claim',
    },
  },
  // forms.projects.claimedDeliverables: a claimed deliverable line.
  claimedDeliverables: {
    errors: {
      deliverableRequired: 'Deliverable is required',
      revenueLedgerRequired: 'Revenue Ledger is required',
      quantityRequired: 'Quantity is required',
      quantityPositive: 'Quantity must be positive',
      quantityValid: 'Valid quantity is required',
    },
    labels: {
      deliverable: 'Deliverable',
      revenueLedger: 'Revenue Ledger',
      certifiedQuantity: 'Certified Quantity',
      rate: 'Rate',
      amount: 'Amount',
      remarks: 'Remarks',
    },
    tooltips: {
      quantityRate: 'Quantity: {quantity} {unit}\nRate: {rate}',
      lineTotal: 'Line Total ({quantity} × {rate}{vat})',
      vatSuffix: ' × {percentage}% VAT',
    },
  },
  // forms.projects.claimAdjustments: an adjustment line.
  claimAdjustments: {
    errors: {
      typeRequired: 'Type is required',
      descriptionRequired: 'Description is required',
      amountRequired: 'Amount is required',
      amountPositive: 'Amount must be greater than 0',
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

  // ---- Mobile: web hardcodes these in English. ----
  mobile: {
    // The claim form's CurrencySelector (web's default label).
    currency: 'Currency',
    // The Yes button of web's confirm dialogs (dictionary.forms.yes).
    yes: 'Yes',
  },
};

export default claims;
