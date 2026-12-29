// Manufacturing strings: Masters > BOMs
// (list, item actions, the bill of materials form with alternatives, the BOM document).
// Read as dictionary.manufacturing.boms. Owner: M3 (bills of materials).
// Keep keys aligned with src/i18n/sw/manufacturing/boms.ts.
const boms = {
  // ---- Copied from web dictionary.forms.boms
  // (src/dictionaries/en/forms/productionAndFuel.json). ----
  titles: {
    edit: 'Edit Bill Of Material',
    new: 'New Bill Of Material',
    quickOutput: 'Quick Output Product Registration',
    quickInput: 'Quick Input Product Registration',
    alternativeInputProducts: 'Alternative Input Products',
    quickAlternative: 'Quick Alternative Input Product Registration',
  },
  labels: {
    outputProduct: 'Output Product',
    inputProduct: 'Input Product',
    alternativeInputProduct: 'Alternative Input Product',
    quantity: 'Quantity',
    // Mobile: web picks the unit inside the quantity field, without a label.
    unit: 'Unit',
  },
  buttons: {
    cancel: 'Cancel',
    submit: 'Submit',
    add: 'Add',
    done: 'Done',
    addAndSubmit: 'Add and Submit',
    submitWithoutAdd: 'Submit without add',
  },
  dialogs: {
    unsavedChanges: 'Unsaved Changes',
    lastItemNotAdded: 'Last item was not added to the list',
  },
  validation: {
    productRequired: 'Product is required',
    quantityRequired: 'Quantity is required',
    quantityPositive: 'Quantity must be a positive number',
    quantityPositiveShort: 'Quantity must be positive',
    quantityNumber: 'Quantity must be a number',
    atLeastOneInput: 'You must add at least one Input item',
    inputProductRequired: 'Input Product is required',
    materialRequired: 'Material is required',
    // Web hardcodes this one in English (measurement-unit-helpers wholeUnitQuantityTest).
    wholeUnit: 'This product is sold in whole units — quantity cannot be a fraction',
  },

  // ---- Mobile: web hardcodes these in English. ----
  list: {
    // BillOfMaterials.jsx: the page title.
    title: 'Bill Of Materials',
  },
  actions: {
    // BillOfMaterialItemAction.jsx: the delete confirmation.
    confirmDeleteTitle: 'Confirm Delete',
    confirmDelete: 'Are you sure you want to delete this Bill Of Material?',
    // Mobile: shown when the server gives no reason.
    deleteFailed: 'The Bill Of Material could not be deleted',
  },
  // preview/BillOfMaterialOnScreen.jsx and preview/BillOfMaterialPDF.jsx.
  document: {
    title: 'BILL OF MATERIAL',
    pdfTitle: 'Bill Of Material',
    outputProduct: 'Output Product',
    outputQuantity: 'Output Quantity',
    totalInputItems: 'Total Input Items',
    inputMaterials: 'INPUT MATERIALS',
    serialNo: 'S/N',
    inputProduct: 'Input Product',
    quantityRequired: 'Quantity Required',
    alternativeOptions: 'Alternative Options',
    noInputMaterials: 'No input materials defined',
    totalAlternativeOptions: 'Total Alternative Options',
    createdBy: 'Created By',
    description: 'Description',
    inputProducts: 'Input Products',
    alternativeInputProducts: 'Alternative Input Products',
    quantity: 'Quantity',
  },
};

export default boms;
