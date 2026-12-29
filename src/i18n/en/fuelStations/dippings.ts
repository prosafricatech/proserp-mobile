// Fuel Stations strings: Dippings (list, View document, Delete).
// Read as dictionary.fuelStations.dippings. Owner: F1 (stations and dippings).
// Keep keys aligned with src/i18n/sw/fuelStations/dippings.ts.
const dippings = {
  // ---- Copied from web dictionary.forms.dippings
  // (src/dictionaries/en/forms/productionAndFuel.json). ----
  titles: {
    edit: 'Edit Dipping',
    new: 'New Dipping',
  },
  labels: {
    asAt: 'As At',
    remarks: 'Remarks',
    tank: 'Tank',
    fuel: 'Fuel',
    reading: 'Reading',
  },
  buttons: {
    add: 'Add',
    cancel: 'Cancel',
    submit: 'Submit',
  },
  validation: {
    dippingDateRequired: 'Dipping Date is required',
    tankReadingRequired: 'Tank reading is required',
    fuelNameRequired: 'Fuel Name is required',
    tankNameRequired: 'Tank Name is required',
  },

  // ---- Mobile: web hardcodes these in English (DippingsItemAction's confirm dialog and error
  // snackbar; the DippingsOnScreen and DippingsPDF documents, which also read labels.asAt, tank,
  // reading and remarks above). The View and Delete menu items use
  // dictionary.processApproval.form.documents.view and dictionary.masters.common.delete. ----
  actions: {
    confirmDelete: 'Are you sure you want to delete this Dipping?',
    deleteFailed: 'Error deleting',
  },
  document: {
    // DippingsOnScreen's heading (and the PDF's document title).
    title: 'Fuel Station Dippings',
    // DippingsPDF's heading.
    pdfTitle: 'Dippings',
    product: 'Product',
    deviation: 'Deviation',
    noReadings: 'No readings available',
    unknownStation: 'Unknown Station',
    notAvailable: 'N/A',
  },
};

export default dippings;
