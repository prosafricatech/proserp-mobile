// Admin and tools strings: Tools > Files Shelf (browse, filter and open attachments).
// Read as dictionary.admin.filesShelf. Owner: A1 (Files Shelf + Invitations).
// Web hardcodes the "related to" and file type names in English; A1 adds them here.
// Keep keys aligned with src/i18n/sw/admin/filesShelf.ts.
const filesShelf = {
  // ---- Copied from web dictionary.filesShelf
  // (src/dictionaries/en/filesShelf/filesShelf.json). ----
  list: {
    labels: {
      relatableNo: 'Relatable No',
      relatableType: 'Relatable Type',
      created: 'Created',
      modified: 'Modified',
      relatedTo: 'Related To',
      fileType: 'File Type',
      from: 'From',
      to: 'To',
    },
    actionTittle: {
      filterDates: 'Filter Dates',
    },
  },

  // ---- Mobile: web AttachmentablesSelector hardcodes these option names in English. Keyed by
  // the value the list sends as attachmentables[]. ----
  attachmentables: {
    payment: 'Payment',
    receipt: 'Receipt',
    journal_voucher: 'Journal Voucher',
    fund_transfer: 'Fund Transfer',
    purchase_order: 'Purchase Order',
    grn: 'Grn',
    sale: 'Sale',
    project: 'Project',
    project_subcontract: 'Sub Contracts',
    delivery_note: 'Delivery Note',
    requisition: 'Requisitions',
    proforma_invoice: 'Proforma Invoice',
    asset_detail: 'Asset',
    budget: 'Budget',
  },

  // ---- Mobile: web FileTypesSelector hardcodes these group names in English. ----
  fileTypes: {
    documents: 'Documents',
    images: 'Images',
    video: 'Video',
    audio: 'Audio',
  },

  // ---- Mobile: the clear button beside the From / To pickers of the filter sheet. ----
  clearDate: 'Clear date',
};

export default filesShelf;
