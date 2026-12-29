// Assets strings: Masters > GL Mappings (list and form).
// Read as dictionary.assets.glMappings. Owner: B1 (asset GL mappings + Fixed Asset Schedule).
// Keep keys aligned with src/i18n/sw/assets/glMappings.ts.
const glMappings = {
  // ---- Copied from web dictionary.glMappings
  // (src/dictionaries/en/assets/assets.json). ----
  list: {
    labels: {
      listHeader: 'Asset GL Mappings',
      category: 'Category',
      assetLedger: 'Asset Ledger',
      accumulatedDepreciationLedger: 'Accumulated Depreciation Ledger',
      depreciationExpenseLedger: 'Depreciation Expense Ledger',
      disposalGainLossLedger: 'Disposal Gain/Loss Ledger',
      actions: 'Actions',
      newCreateLabel: 'New GL Mapping',
    },
    actionsTitle: {
      labels: {
        edit: 'Edit',
        delete: 'Delete',
      },
    },
    dialog: {
      showDialog: {
        title: 'Confirm Delete?',
        content:
          'If you say yes, this mapping will be deleted provided no assets are registered under this category',
      },
    },
  },
  form: {
    title: 'New Asset GL Mapping',
    editTitle: 'Edit Asset GL Mapping',
    sections: {
      defaults: 'Defaults for new assets in this category (optional)',
    },
    labels: {
      category: 'Product Category',
      assetLedger: 'Asset Ledger',
      accumulatedDepreciationLedger: 'Accumulated Depreciation Ledger',
      depreciationExpenseLedger: 'Depreciation Expense Ledger',
      disposalGainLossLedger: 'Disposal Gain/Loss Ledger',
      defaultUsefulLifeMonths: 'Default Useful Life (Months)',
      defaultDepreciationMethod: 'Default Depreciation Method',
      defaultDepreciationRate: 'Default Depreciation Rate (% per year)',
    },
    help: {
      defaultUsefulLifeMonths: 'Used to pre-fill Straight Line registrations',
      defaultDepreciationRate: 'Used to pre-fill Reducing Balance registrations',
    },
    buttons: {
      save: 'Save',
      cancel: 'Cancel',
    },
    messages: {
      createSuccess: 'Asset GL mapping was created successfully',
      updateSuccess: 'Asset GL mapping was updated successfully',
      deleteSuccess: 'Asset GL mapping was deleted successfully',
    },
    errors: {
      validation: {
        productCategoryId: {
          required: 'Category is required',
        },
        assetLedgerId: {
          required: 'Asset ledger is required',
        },
        accumulatedDepreciationLedgerId: {
          required: 'Accumulated depreciation ledger is required',
        },
        depreciationExpenseLedgerId: {
          required: 'Depreciation expense ledger is required',
        },
        disposalGainLossLedgerId: {
          required: 'Disposal gain/loss ledger is required',
        },
      },
    },
  },

  // ---- Mobile: the "—" option of the default method (no default; hardcoded in web's form),
  // the message for text that is not a number (web's number inputs cannot hold any), and the
  // delete failure web shows only as the server's text. ----
  mobile: {
    noDefaultMethod: '—',
    enterNumber: 'Enter a number',
    deleteFailed: 'Could not delete the GL mapping',
  },
};

export default glMappings;
