// Assets strings: the Asset Register (list, filters, row actions, the asset form with its
// activate mode, the opening-balance Excel import) and the disposal dialog.
// Read as dictionary.assets.register. Owner: B3 (asset register + disposal + Excel import).
// The depreciation method names are in dictionary.assets.common.depreciationMethods.
// Keep keys aligned with src/i18n/sw/assets/register.ts.
const register = {
  // ---- Copied from web dictionary.register (src/dictionaries/en/assets/assets.json).
  // Its form.methods is dictionary.assets.common.depreciationMethods. ----
  list: {
    labels: {
      listHeader: 'Asset Register',
      code: 'Asset No.',
      asset: 'Asset',
      category: 'Category',
      store: 'Store',
      custodian: 'Custodian',
      costCenter: 'Cost Center',
      location: 'Store / Cost Center',
      status: 'Status',
      netBookValue: 'Net Book Value',
      actions: 'Actions',
      newCreateLabel: 'Register Asset',
      importLabel: 'Import Opening Balances',
      searchPlaceholder: 'Search assets...',
      allCategories: 'All Categories',
      allStores: 'All Stores',
      allStatuses: 'All Statuses',
    },
    status: {
      draft: 'Draft',
      active: 'Active',
      under_maintenance: 'Under Maintenance',
      disposed: 'Disposed',
    },
    actionsTitle: {
      labels: {
        edit: 'Edit',
        activate: 'Activate',
        dispose: 'Dispose',
        delete: 'Delete',
      },
    },
    dialog: {
      showDialog: {
        title: 'Confirm Delete?',
        content:
          'If you say yes, this asset will be deleted provided it has no depreciation or disposal history',
      },
    },
  },
  form: {
    title: 'Register Asset',
    editTitle: 'Edit Asset',
    activateTitle: 'Activate Asset',
    sections: {
      product: 'What was acquired',
      cost: 'Cost',
      depreciation: 'Depreciation',
      location: 'Location',
    },
    labels: {
      product: 'Asset Product',
      identification: 'Identification / Serial No',
      remarks: 'Remarks',
      acquisitionDate: 'Acquisition Date',
      acquisitionCost: 'Acquisition Cost',
      salvageValue: 'Salvage Value',
      depreciationMethod: 'Depreciation Method',
      usefulLifeMonths: 'Useful Life (Months)',
      depreciationRate: 'Depreciation Rate (% per year)',
      depreciationStartDate: 'Depreciation Start Date',
      accumulatedDepreciationBf: 'Accumulated Depreciation To Date',
      store: 'Store',
      custodian: 'Custodian',
      costCenter: 'Cost Center',
      status: 'Status',
      postJournal: 'Post a capitalization journal',
      creditLedger: 'Credit Ledger',
      isBookable: 'Bookable',
      billingProduct: 'Billing Product',
    },
    help: {
      postJournal:
        "Debits the category's asset ledger for the acquisition cost. Leave off if the cost already sits in your ledgers.",
      financialsLocked:
        'Depreciation has already been charged for this asset — cost and depreciation terms can no longer be edited.',
      isBookable: 'Makes this asset selectable on the Asset Bookings calendar.',
      billingProduct:
        'The service/product added to the sale when this asset\'s booking is billed (e.g. "Hall Charges"). Optional — leave blank to pick it manually each time.',
    },
    buttons: {
      save: 'Save',
      cancel: 'Cancel',
      activate: 'Activate',
    },
    messages: {
      createSuccess: 'Asset was registered successfully',
      updateSuccess: 'Asset was updated successfully',
      activateSuccess: 'Asset was activated successfully',
      deleteSuccess: 'Asset was deleted successfully',
    },
    errors: {
      validation: {
        product: {
          required: 'Select the asset product',
        },
        identification: {
          required: 'Identification / serial number is required',
        },
        acquisitionDate: {
          required: 'Acquisition date is required',
        },
        acquisitionCost: {
          required: 'Acquisition cost is required',
          positive: 'Acquisition cost must be greater than 0',
        },
        salvageValue: {
          lessThan: 'Salvage value must be less than acquisition cost',
        },
        accumulatedDepreciationBf: {
          max: 'Accumulated depreciation cannot exceed acquisition cost',
        },
        depreciationMethod: {
          required: 'Depreciation method is required',
        },
        usefulLifeMonths: {
          required: 'Useful life is required for straight line depreciation',
        },
        depreciationRate: {
          required: 'Depreciation rate is required for reducing balance depreciation',
        },
        depreciationStartDate: {
          required: 'Depreciation start date is required',
        },
        creditLedger: {
          required: 'Choose the ledger to credit',
        },
      },
    },
  },
  profile: {
    tabs: {
      overview: 'Overview',
      schedule: 'Depreciation Schedule',
      disposal: 'Disposal',
    },
    labels: {
      acquisitionCost: 'Acquisition Cost',
      accumulatedDepreciation: 'Accumulated Depreciation',
      netBookValue: 'Net Book Value',
      period: 'Period',
      charge: 'Charge',
      accumulatedAfter: 'Accumulated After',
      nbvAfter: 'NBV After',
    },
  },
  import: {
    title: 'Import Opening Balances',
    description:
      'Import fixed assets from an Excel opening-balance template. By default no journals are posted — figures are assumed to already sit in your ledgers.',
    downloadTemplate: 'Download Template',
    downloading: 'Downloading...',
    uploadInstructions:
      'Upload the filled template. Rows with an existing serial number under the same product are skipped, so re-uploading a corrected file is safe.',
    postJournal: 'Post a capitalization journal for this upload',
    postJournalHelp:
      "Only tick this if these assets have never been recorded in your books at all. One journal is posted per category, crediting the ledger you choose below for the net cost (accumulated depreciation to date is credited straight to each category's own Accumulated Depreciation Ledger instead).",
    selectFile: 'Select Excel File',
    removeFile: 'Remove File',
    uploadAndImport: 'Upload & Import',
    importing: 'Uploading...',
    importAnother: 'Import Another File',
    summary: 'Import Summary',
    imported: 'Imported',
    skipped: 'Skipped',
    errors: 'Errors',
    rowErrorsHeader: 'Skipped Rows',
  },

  // ---- Copied from web dictionary.disposal
  // (src/dictionaries/en/assets/assets.json). ----
  disposal: {
    form: {
      title: 'Dispose Asset',
      labels: {
        disposalDate: 'Disposal Date',
        disposalMethod: 'Disposal Method',
        proceeds: 'Proceeds',
        proceedsLedger: 'Proceeds Ledger',
        costCenter: 'Cost Center',
        remarks: 'Remarks',
        netBookValue: 'Net Book Value at Disposal',
        gainLoss: 'Gain / (Loss)',
      },
      methods: {
        sold: 'Sold',
        scrapped: 'Scrapped',
        written_off: 'Written Off',
      },
      buttons: {
        save: 'Dispose',
        cancel: 'Cancel',
        undo: 'Undo Disposal',
      },
      messages: {
        success: 'Asset was disposed of successfully',
        undoSuccess: 'Disposal has been reversed successfully',
        undoConfirm:
          'If you say yes, this disposal will be reversed and the asset will go back into service. This cannot be undone.',
      },
      errors: {
        validation: {
          disposalDate: {
            required: 'Disposal date is required',
          },
          disposalMethod: {
            required: 'Disposal method is required',
          },
          proceeds: {
            required: 'Enter the sale proceeds (0 if none)',
          },
          proceedsLedger: {
            required: 'Choose the bank or receivable ledger for the proceeds',
          },
        },
      },
    },
    dialog: {
      showDialog: {
        title: 'Confirm Undo Disposal?',
        content:
          'If you say yes, this disposal will be reversed, its journals removed, and the asset put back in service',
      },
    },
  },

  // ---- Mobile: text web hardcodes in English or leaves to yup's defaults. ----
  mobile: {
    validation: {
      // Web's bare .positive() on the useful life and the depreciation rate.
      positive: 'Must be greater than 0',
    },
    // The clear button beside the custodian (web Autocomplete's clear icon).
    clearSelection: 'Clear selection',
    // The clear button of a category or store filter in use.
    clearFilter: 'Clear filter',
    // Web's BFF names the template file and answers a failed template with this text.
    templateFileName: 'Asset Register Import Template',
    templateFailed: 'Failed to generate the import template',
    // Undo disposal on an asset the list sent without its disposal record.
    disposalMissing: "This asset's disposal record could not be found",
    somethingWentWrong: 'Something went wrong',
    // The attachments dialog's "No attachments for this {name}" (web passes "Asset").
    attachmentName: 'Asset',
  },
};

export default register;
