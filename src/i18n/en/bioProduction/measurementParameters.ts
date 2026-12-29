// Bio Farming strings: Bio Masters > Measurement Parameters.
// Read as dictionary.bioProduction.measurementParameters. Owner: B1 (Bio masters).
// Keep keys aligned with src/i18n/sw/bioProduction/measurementParameters.ts.
const measurementParameters = {
  // ---- Copied from web dictionary.bioProduction.measurementParameters
  // (src/dictionaries/en/bioProduction/bioProduction.json). ----
  pageTitle: 'Measurement Parameters',
  new: 'New Parameter',
  newTitle: 'New Measurement Parameter',
  editTitle: 'Edit {name}',
  searchPlaceholder: 'Search parameters',
  allTypes: 'All unit types',
  labels: {
    name: 'Parameter',
    unit: 'Unit of measure (optional)',
    decimals: 'Decimals',
    types: 'Measured on',
    limits: 'Limits',
    watch: 'Watch',
    critical: 'Critical',
    min: 'Lowest',
    max: 'Highest',
    status: 'Status',
  },
  placeholders: {
    unit: 'e.g. mg/L, °C',
  },
  help: {
    legacyUnit:
      'Shown as "{label}" from before units were chosen from the list. Pick a unit to replace it, or save to remove it.',
    types: 'The kinds of unit this is measured on. Leave empty to offer it for every kind of unit.',
    limits:
      'Watch is the range a reading should stay in: outside it, the reading is flagged amber. Critical wraps the watch range: outside it, the reading is flagged red. Leave a limit empty if it does not matter.',
  },
  messages: {
    deleteContent:
      'This parameter will be removed. A parameter that already has readings cannot be deleted; set it to inactive instead.',
    watch: 'Outside the watch range ({range})',
    critical: 'Outside the critical range ({range})',
  },
  validation: {
    nameRequired: 'Parameter name is required',
    numberInvalid: 'Enter a number',
    decimalsInvalid: 'Enter a whole number from 0 to 6',
  },
  status: {
    ok: 'Normal',
    watch: 'Watch',
    critical: 'Critical',
  },
};

export default measurementParameters;
