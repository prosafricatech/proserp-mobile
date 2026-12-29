// Bio Farming strings: Bio Masters > Unit Groups.
// Read as dictionary.bioProduction.unitGroups. Owner: B1 (Bio masters).
// Keep keys aligned with src/i18n/sw/bioProduction/unitGroups.ts.
const unitGroups = {
  // ---- Copied from web dictionary.bioProduction.unitGroups
  // (src/dictionaries/en/bioProduction/bioProduction.json). ----
  pageTitle: 'Unit Groups',
  new: 'New Unit Group',
  newTitle: 'New Unit Group',
  editTitle: 'Edit: {name}',
  labels: {
    farm: 'Farm',
    parent: 'Inside group',
    name: 'Group name',
    code: 'Code',
    description: 'Description',
    status: 'Status',
    units: 'Production units in this group (not counting groups inside it)',
    unitsShort: 'units',
    groups: 'Groups inside this group',
    groupsShort: 'groups',
  },
  placeholders: {
    name: 'e.g. Line 3, or Group 1',
  },
  help: {
    code: 'A short code for your own use, such as L3. Optional.',
  },
  noParent:
    'Leave empty for a top-level group, such as a Line. Choose a group to put this one inside it, such as Group 1 inside Line 3.',
  messages: {
    deleteContent:
      'Are you sure you want to delete this group? It must have no production units and no groups inside it.',
  },
  validation: {
    farmRequired: 'Choose a farm',
    nameRequired: 'Group name is required',
    // Mobile: web leaves yup's English default for the 20-character limit.
    codeMax: 'Use at most 20 characters',
  },
  searchPlaceholder: 'Search by group name',
  costReport: 'Open the Cost by group report',
};

export default unitGroups;
