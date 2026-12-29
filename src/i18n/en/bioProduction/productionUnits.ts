// Bio Farming strings: Bio Masters > Production Units (bulk add, move, environment).
// Read as dictionary.bioProduction.productionUnits. Owner: B1 (Bio masters).
// Keep keys aligned with src/i18n/sw/bioProduction/productionUnits.ts.
const productionUnits = {
  // ---- Copied from web dictionary.bioProduction.productionUnits
  // (src/dictionaries/en/bioProduction/bioProduction.json). ----
  environment: {
    open: 'Conditions',
    title: 'Conditions in {name}',
    period: 'Period',
    days: 'Last {count} days',
    none: 'No readings yet for this unit.',
    noReadings: 'No readings',
    limits: 'Watch {watch} · Critical {critical}',
    outOfRangeHint: '{count} of {total} readings were outside the watch range',
  },
  buttons: {
    addSpecies: 'Add species',
    removeSpecies: 'Remove',
  },
  pageTitle: 'Production Units',
  new: 'New Production Unit',
  newTitle: 'New Production Unit',
  editTitle: 'Edit: {name}',
  labels: {
    group: 'Group',
    suitability: 'Suitable for',
    species: 'Species',
    suitableStages: 'Stages',
    allStages: 'All stages',
    farm: 'Farm',
    name: 'Name',
    type: 'Type',
    capacity: 'Capacity',
    capacityUnit: 'Capacity unit',
    status: 'Status',
    maxBatches: 'Max batches',
    occupancy: 'Occupancy',
  },
  placeholders: {
    name: 'e.g. Pond 1',
  },
  types: {
    pond: 'Pond',
    cage: 'Cage',
    tank: 'Tank',
    house: 'House',
    pen: 'Pen',
  },
  messages: {
    deleteContent: 'Are you sure you want to delete this production unit?',
  },
  validation: {
    farmRequired: 'Choose a farm',
    nameRequired: 'Name is required',
    typeRequired: 'Choose a type',
    capacityInvalid: 'Capacity must be zero or more',
    maxBatchesInvalid: 'Enter a whole number of 1 or more',
  },
  searchPlaceholder: 'Search by unit name',
  help: {
    suitability:
      'The species (and stages of them) this unit is set up for. A batch can only be placed or moved here if it matches. Leave empty to allow any species and stage.',
    maxBatches:
      'How many batches can be in this unit at once: 1 for a cage, tank or house; more for a shared pond.',
  },
  bulk: {
    open: 'Add several units at once',
    title: 'Add Several Production Units',
    labels: {
      prefix: 'Name starts with',
      from: 'From number',
      to: 'To number',
    },
    placeholders: {
      prefix: 'e.g. 3G1C',
    },
    preview: 'This makes {count} units: {first} to {last}.',
    submit: 'Create {count}',
    validation: {
      prefixRequired: 'Enter how the names start',
      numberInvalid: 'Enter a whole number, zero or more',
      toBeforeFrom: 'The last number must not be below the first',
    },
  },
  move: {
    selected: '{count} units selected',
    toGroup: 'Move to group',
    apply: 'Move',
    remove: 'Take out of group',
    clear: 'Clear',
  },
  occupancy: {
    free: 'Free',
    holds: '{held} of {max}',
  },
};

export default productionUnits;
