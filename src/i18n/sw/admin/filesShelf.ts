import type en from '../../en/admin/filesShelf';

// Swahili for dictionary.admin.filesShelf; typed against the English file.
const filesShelf: typeof en = {
  // ---- Copied from web dictionary.filesShelf
  // (src/dictionaries/sw/filesShelf/filesShelf.json). ----
  list: {
    labels: {
      relatableNo: 'Nambari Inayohusiana',
      relatableType: 'Aina Inayohusiana',
      created: 'Imeundwa',
      modified: 'Imerekebishwa',
      relatedTo: 'Inayohusiana na',
      fileType: 'Aina ya Faili',
      from: 'Kutoka',
      to: 'Hadi',
    },
    actionTittle: {
      filterDates: 'Chuja Tarehe',
    },
  },

  // ---- Mobile: web AttachmentablesSelector hardcodes these option names in English. Keyed by
  // the value the list sends as attachmentables[]. ----
  attachmentables: {
    payment: 'Malipo',
    receipt: 'Risiti',
    journal_voucher: 'Hati ya Jarida',
    fund_transfer: 'Uhamisho wa Fedha',
    purchase_order: 'Agizo la Ununuzi',
    grn: 'GRN',
    sale: 'Mauzo',
    project: 'Mradi',
    project_subcontract: 'Mikataba Midogo',
    delivery_note: 'Hati ya Uwasilishaji',
    requisition: 'Maombi',
    proforma_invoice: 'Ankara ya Proforma',
    asset_detail: 'Mali',
    budget: 'Bajeti',
  },

  // ---- Mobile: web FileTypesSelector hardcodes these group names in English. ----
  fileTypes: {
    documents: 'Nyaraka',
    images: 'Picha',
    video: 'Video',
    audio: 'Sauti',
  },

  // ---- Mobile: the clear button beside the From / To pickers of the filter sheet. ----
  clearDate: 'Futa tarehe',
};

export default filesShelf;
