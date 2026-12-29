// Project Management strings for the updates tab: updates, task progress and material used (read as
// dictionary.projectManagement.updates). Filled by S5. Keep keys aligned with
// src/i18n/sw/projectManagement/updates.ts.
const updates = {
  // ---- Copied from web dictionary.projectManagement.updates
  // (src/dictionaries/en/projectManagement/projectsCore.json). ----
  list: {
    fromDate: 'From Date',
    toDate: 'To Date',
    confirmDeleteText: 'Are you sure you want to delete this Update?',
    noTaskProgress: 'No task progress recorded.',
    noMaterialsUsed: 'No materials used.',
    tabs: {
      description: 'Description',
      tasksProgress: 'Tasks Progress',
    },
    materialsUsed: 'Materials Used:',
  },

  // ---- Copied from web dictionary.projectManagement.taskProgress (projectsCore.json). ----
  taskProgress: {
    projectTaskRequired: 'Project Task is required',
    quantityRequired: 'Quantity is required',
    quantityPositive: 'Quantity must be greater than zero',
    exceedProjectBalance:
      'Quantity should not exceed remaining project balance: {remaining} {unit}.',
    exceedSubcontractBalance:
      'Quantity should not exceed subcontract balance: {remainingSub} {unit}. Project balance: {remaining} {unit}.',
    executionDate: 'Execution Date',
    subcontractOptional: 'Subcontract (Optional)',
    projectTask: 'Project Task',
    quantityExecuted: 'Quantity Executed',
    remarks: 'Remarks',
    taskProgressTabs: 'Task progress tabs',
    materialUsed: 'Material Used',
    // Web TaskProgress.jsx hardcodes its buttons in English.
    add: 'Add',
    done: 'Done',
  },

  // ---- Copied from web dictionary.forms.projects.updates
  // (src/dictionaries/en/forms/projectsAndMisc.json). ----
  form: {
    titles: {
      edit: 'Edit Project Update',
      new: 'New Project Update',
    },
    buttons: {
      cancel: 'Cancel',
      next: 'Next >',
      submit: 'Submit',
      returnAndAdd: 'Return and Add',
      submitWithoutAdd: 'Submit without add',
    },
    dialogs: {
      unsavedChanges: 'Unsaved Changes',
      lastItemNotAdded: 'Last item was not added to the list',
    },
  },

  // ---- Copied from web dictionary.forms.projects.materialIssued (projectsAndMisc.json). ----
  materialIssued: {
    errors: {
      productRequired: 'Product is required',
      quantityRequired: 'Quantity is required',
      quantityPositive: 'Quantity must be positive',
      exceedsBalance: 'Quantity exceeds available balance',
      negativeBalance:
        'This quantity will lead to negative balance. Current balance today is {balance}',
      // Web measurement-unit-helpers.js wholeUnitQuantityTest (hardcoded English there).
      wholeUnit: 'This product is sold in whole units — quantity cannot be a fraction',
    },
    labels: {
      availableBalance: 'Available Balance',
      quantity: 'Quantity',
      remarks: 'Remarks',
      // The default labels of web ProductSelect and StoreSelector (hardcoded English there).
      product: 'Select Product',
      store: 'Store',
    },
    buttons: {
      done: 'Done',
      add: 'Add',
    },
  },

  // ---- The description editor: the button titles of web's react-simple-wysiwyg toolbar
  // (English in the library) and its link prompt. ----
  editor: {
    toolbar: 'Formatting',
    undo: 'Undo',
    redo: 'Redo',
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strikeThrough: 'Strike through',
    numberedList: 'Numbered list',
    bulletList: 'Bullet list',
    link: 'Link',
    clearFormatting: 'Clear formatting',
    htmlMode: 'HTML mode',
    styles: 'Styles',
    normal: 'Normal',
    header1: 'Header 1',
    header2: 'Header 2',
    code: 'Code',
    url: 'URL',
    ok: 'OK',
    cancel: 'Cancel',
  },
};

export default updates;
