// Bio Farming strings: Bio Masters > Farms.
// Read as dictionary.bioProduction.farms. Owner: B1 (Bio masters).
// Keep keys aligned with src/i18n/sw/bioProduction/farms.ts.
const farms = {
  // ---- Copied from web dictionary.bioProduction.farms
  // (src/dictionaries/en/bioProduction/bioProduction.json). ----
  pageTitle: 'Farms',
  new: 'New Farm',
  newTitle: 'New Farm',
  editTitle: 'Edit: {name}',
  labels: {
    name: 'Farm name',
    address: 'Location / address',
    status: 'Status',
    costCenter: 'Cost center',
    productionUnits: 'Production units',
    users: 'Users',
    inputCategories: 'Product categories for inputs',
    outputCategories: 'Product categories for outputs',
  },
  costCenterMode: {
    heading: 'Cost center',
    create: 'Create a new cost center for this farm',
    adopt: 'Use an existing cost center',
    adoptHelp:
      'Production and sales then post to the same cost center, with its history intact. Pick the one a sales outlet or project already uses.',
    createHelp: "A cost center with the farm's name is created.",
    fixedHelp: 'The cost center is fixed once the farm is created.',
    select: 'Cost center',
  },
  messages: {
    deleteContent:
      'Are you sure you want to delete this farm? Its cost center is kept unless the farm created it.',
  },
  validation: {
    nameRequired: 'Farm name is required',
    costCenterRequired: 'Choose the cost center to use',
  },
  searchPlaceholder: 'Search by farm name or location',
  help: {
    users:
      'People who work on this farm. Only they, and people who can see every cost center, can see the farm and its units, batches and records. You are added automatically when you create a farm.',
    inputCategories:
      'Only products in these categories can be fed, treated or applied on this farm. Leave empty to allow any product.',
    outputCategories:
      'Only products in these categories can be harvested or collected into stock from this farm. Leave empty to allow any product.',
  },
};

export default farms;
