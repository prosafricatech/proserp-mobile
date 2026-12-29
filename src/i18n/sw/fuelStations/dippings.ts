import type en from '../../en/fuelStations/dippings';

// Swahili for dictionary.fuelStations.dippings; typed against the English file.
const dippings: typeof en = {
  // ---- Copied from web dictionary.forms.dippings
  // (src/dictionaries/sw/forms/productionAndFuel.json). ----
  titles: {
    edit: 'Hariri Upimaji wa Tanki',
    new: 'Upimaji Mpya wa Tanki',
  },
  labels: {
    asAt: 'Kufikia Tarehe',
    remarks: 'Maoni',
    tank: 'Tanki',
    fuel: 'Mafuta',
    reading: 'Usomaji',
  },
  buttons: {
    add: 'Ongeza',
    cancel: 'Ghairi',
    submit: 'Wasilisha',
  },
  validation: {
    dippingDateRequired: 'Tarehe ya Upimaji inahitajika',
    tankReadingRequired: 'Usomaji wa tanki unahitajika',
    fuelNameRequired: 'Jina la Mafuta linahitajika',
    tankNameRequired: 'Jina la Tanki linahitajika',
  },

  // ---- Mobile: web hardcodes these in English (DippingsItemAction's confirm dialog and error
  // snackbar; the DippingsOnScreen and DippingsPDF documents, which also read labels.asAt, tank,
  // reading and remarks above). The View and Delete menu items use
  // dictionary.processApproval.form.documents.view and dictionary.masters.common.delete. ----
  actions: {
    confirmDelete: 'Una uhakika unataka kufuta upimaji huu wa tanki?',
    deleteFailed: 'Hitilafu wakati wa kufuta',
  },
  document: {
    // DippingsOnScreen's heading (and the PDF's document title).
    title: 'Upimaji wa Matanki wa Kituo cha Mafuta',
    // DippingsPDF's heading.
    pdfTitle: 'Upimaji wa Matanki',
    product: 'Bidhaa',
    deviation: 'Mkengeuko',
    noReadings: 'Hakuna usomaji uliopo',
    unknownStation: 'Kituo kisichojulikana',
    notAvailable: 'N/A',
  },
};

export default dippings;
