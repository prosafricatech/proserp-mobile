// Bio Farming strings: Bio Masters > Species Templates.
// Read as dictionary.bioProduction.speciesTemplates. Owner: B1 (Bio masters).
// Keep keys aligned with src/i18n/sw/bioProduction/speciesTemplates.ts.
const speciesTemplates = {
  // ---- Copied from web dictionary.bioProduction.speciesTemplates
  // (src/dictionaries/en/bioProduction/bioProduction.json). ----
  pageTitle: 'Species Templates',
  new: 'New Species Template',
  newTitle: 'New Species Template',
  editTitle: 'Edit: {name}',
  labels: {
    products: 'Products it yields',
    name: 'Species name',
    description: 'Description',
    trackingMode: 'Tracking',
    status: 'Status',
    stages: 'Stages',
    stageCount: '{count} stages',
    stageName: 'Stage',
    purpose: 'Purpose',
    durationDays: 'Duration (days)',
    entryWeight: 'Entry weight',
    targetWeight: 'Target weight',
    feedProducts: 'Feeds used in this stage',
    normalMortality: 'Normal mortality (%)',
    countLabel: 'Counted as',
    usefulLife: 'Useful life (days)',
    salvageValue: 'Value per head at the end',
    weightUnit: 'Weight unit',
    depreciation: 'Depreciation',
    feedingBands: 'Feeding table by {animals} weight',
    bandFrom: 'From weight',
    bandTo: 'To weight',
    rateStart: 'Rate at start (% a day)',
    rateEnd: 'Rate at end (% a day)',
    activities: 'Recurring activities',
    activityName: 'Activity (e.g. Net change)',
    everyDays: 'Every (days)',
    graceDays: 'Grace (days)',
    appliesTo: 'Applies to',
    allUnits: 'All units',
  },
  trackingModes: {
    batch: 'By batch (counts and average weight)',
    individual: 'Individual animals',
  },
  purposes: {
    consumable: 'Consumable (grown out for sale)',
    bearer: 'Bearer (breeding stock)',
  },
  help: {
    products:
      'The products this species puts into stock, such as eggs for layers or live birds for broilers. Harvest and Collect produce offer only these. Leave empty to allow any product.',
    stages:
      "List the stages in the order a batch passes through them. Normal mortality is the share of a stage's opening count that is expected to be lost; losses beyond it are written off as abnormal. Leave it empty until the rates are confirmed.",
    countLabel: 'What the animals are called on screens, e.g. fish or birds.',
    depreciation:
      'Depreciation is a straight line over the useful life, down to the value per head at the end. It is added to the cost of the produce collected, so the animals are carried at roughly that value when they are sold or slaughtered.',
    weightUnit:
      'The unit weights are entered and shown in for this species, such as grams for fingerlings and kilograms for cattle. They are stored in grams, so changing it later does not alter any weight already recorded.',
    feedingBands:
      "The feed expert's table: for {animals} from one weight up to another, the feed and the feeding rate (% of body weight a day). The rate slides in a straight line from the start rate at the band's lower weight to the end rate at its upper weight, so it follows the {animals} as they grow. The feed projection uses this table for every rate and feed, so the stages only set timing, weights and mortality. Feeds listed together share the day's feed equally.",
    activities:
      'Work this stage calls for again and again, such as changing the nets. Set how often it should be done and how many days of grace to allow. Staff log it from Daily Records, Activities, and a batch that is late appears under Needs attention on the dashboard. Leave "Applies to" empty for every unit, or pick the kinds of unit that need it.',
  },
  buttons: {
    addStage: 'Add stage',
    removeStage: 'Remove stage',
    moveUp: 'Move up',
    moveDown: 'Move down',
    addBand: 'Add weight band',
    removeBand: 'Remove band',
    addActivity: 'Add activity',
    removeActivity: 'Remove activity',
  },
  messages: {
    deleteContent: 'Are you sure you want to delete this species template?',
  },
  validation: {
    nameRequired: 'Species name is required',
    stageNameRequired: 'Stage name is required',
    atLeastOneStage: 'Add at least one stage',
    mortalityRange: 'Enter a percentage between 0 and 100',
    numberInvalid: 'Enter a number of zero or more',
    activityNameRequired: 'Name the activity',
    activityEvery: 'Enter how often, in whole days (1 or more)',
    // Mobile: web leaves yup's English default for the 30-character limit.
    countLabelMax: 'Use at most 30 characters',
  },
  searchPlaceholder: 'Search by species name',
  weightUnits: {
    g: 'Grams (g)',
    kg: 'Kilograms (kg)',
  },
};

export default speciesTemplates;
