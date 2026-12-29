// Bio Farming strings: words every Bio Farming screen shares (buttons, statuses, delete).
// Read as dictionary.bioProduction.common. Owner: scaffold (S0).
// Keep keys aligned with src/i18n/sw/bioProduction/common.ts.
const common = {
  // ---- Copied from web dictionary.bioProduction.common
  // (src/dictionaries/en/bioProduction/bioProduction.json). ----
  submit: 'Save',
  cancel: 'Cancel',
  edit: 'Edit',
  delete: 'Delete',
  actions: 'Actions',
  status: 'Status',
  active: 'Active',
  inactive: 'Inactive',
  confirmDeleteTitle: 'Confirm Delete',
  searchPlaceholder: 'Search',

  // ---- Mobile: web hardcodes this in English (animalText.ts: what a species is counted as when its
  // template names nothing). ----
  defaultAnimals: 'fish',
};

export default common;
