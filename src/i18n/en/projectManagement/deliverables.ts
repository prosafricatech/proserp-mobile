// Project Management strings for the deliverables tab and the Excel bulk import (read as
// dictionary.projectManagement.deliverables). Keep keys aligned with
// src/i18n/sw/projectManagement/deliverables.ts. The form labels shared with the other project
// forms (name, code, weight, position...) are in core.shared.
const deliverables = {
  // ---- Copied from web dictionary.projectManagement.deliverables
  // (src/dictionaries/en/projectManagement/wbsBudgetsClaims.json). ----
  title: 'Deliverables',
  tasks: 'Tasks',
  summary: 'Summary',
  edit: 'Edit',
  delete: 'Delete',
  confirmDelete: 'Confirm Delete',
  confirmDeleteText: 'Are you sure you want to delete this Deliverable?',
  confirmDeleteGroupText: 'Are you sure you want to delete this Deliverable Group?',
  failedToDelete: 'Failed to delete',
  showingOf: 'Showing {shown} of {total}',
  loadMore: 'Load more deliverables',
  groupNotFound: 'No Deliverable Group Found',
  noTasks: 'This Deliverable has no Task to contribute',
  execution: 'Execution',
  time: 'Time',
  noData: 'No deliverable data available',
  certification: 'Certification',
  bulkImport: {
    title: 'Bulk Import Deliverables',
    intro:
      'Import deliverable groups and their line items for {project} using Excel. Downloading the template again later also exports whatever is currently in this project.',
    downloadTemplate: 'Download Template',
    uploadExcel: 'Upload Excel',
    gettingStarted: 'Getting Started',
    gettingStartedText:
      'Download the Excel template below. Fill in one row per deliverable group/line item following the format in the Instructions sheet. If this project already has deliverables, the download comes pre-filled with them.',
    templateName: 'Deliverables Template',
    templateDesc: 'Groups, nested groups and deliverable line items in one sheet',
    downloading: 'Downloading...',
    uploadInstructions: 'Upload Instructions',
    uploadInstructionsText:
      'Upload the filled Excel file. Groups whose code already exists are reused, and deliverables whose description already exists in their group are skipped - so re-uploading a corrected file is safe.',
    readyToUpload: 'Ready to upload',
    removeFile: 'Remove File',
    uploading: 'Uploading...',
    uploadAndImport: 'Upload & Import',
    noFileSelected: 'No file selected',
    selectExcelFile: 'Select Excel File',
    importSummary: 'Import Summary',
    imported: 'Imported',
    skipped: 'Skipped',
    errors: 'Errors',
    totalProcessed: 'Total Processed',
    skippedRowsOne: 'Skipped Rows ({count} row)',
    skippedRowsMany: 'Skipped Rows ({count} rows)',
    rowNo: 'Row No.',
    errorDescription: 'Error Description',
    allImportedOne: 'All {count} row was imported successfully!',
    allImportedMany: 'All {count} rows were imported successfully!',
    importAnother: 'Import Another File',
    somethingWentWrong: 'Something went wrong',
    projectFallback: 'Project',
    templateDownloaded: 'Template downloaded successfully',
    errorsFound: '{message}. {count} error(s) found. Check the details below.',
    importedSuccess: 'Deliverables imported successfully',
    importedSkipped: '{message}. {imported} imported, {skipped} skipped.',
    nothingImported: 'Nothing was imported. Please check the errors below.',
  },

  // ---- Copied from web dictionary.forms.projects.deliverableGroups
  // (src/dictionaries/en/forms/projectsAndMisc.json). ----
  groupForm: {
    errors: {
      nameRequired: 'Group name is required',
    },
    titles: {
      edit: 'Edit: {name}',
      new: 'New Deliverable Groups',
    },
  },

  // ---- Copied from web dictionary.forms.projects.deliverables. Its labels.after (the position
  // options) is core.shared.afterDescription. ----
  form: {
    errors: {
      descriptionRequired: 'Description is required',
      unitRequired: 'Measurement Unit is required',
      quantityRequired: 'Quantity is required',
      wholeUnit: 'This unit is whole-units-only — quantity cannot be a fraction',
      contractRateRequired: 'Contract rate is required when client is selected',
      contractRateNumber: 'Contract rate must be a number',
    },
    titles: {
      edit: 'Edit Deliverable',
      add: 'Add {name} Deliverable',
    },
  },

  // ---- Mobile only: fallbacks where web shows the backend message (or nothing), and the
  // accessibility hints of the expandable cards. ----
  mobile: {
    expandGroup: 'Show group details',
    collapseGroup: 'Hide group details',
    expandDeliverable: 'Show deliverable details',
    collapseDeliverable: 'Hide deliverable details',
    groupSaved: 'Deliverable group saved',
    groupDeleted: 'Deliverable group deleted',
    deliverableSaved: 'Deliverable saved',
    deliverableDeleted: 'Deliverable deleted',
    saveFailed: 'The changes could not be saved',
    detailsLoadFailed: 'The deliverable details could not be loaded',
    clearPosition: 'Clear position',
    fileSize: '{size} KB',
  },
};

export default deliverables;
