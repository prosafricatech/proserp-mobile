// Bio Farming strings: Bio Farming reports.
// Read as dictionary.bioProduction.reports. Owner: B4 (dashboard, reports, feed projection).
// Keep keys aligned with src/i18n/sw/bioProduction/reports.ts.
const reports = {
  // ---- Copied from web dictionary.bioProduction.reports
  // (src/dictionaries/en/bioProduction/bioProduction.json). ----
  pageTitle: 'Reports',
  cards: {
    'group-cost': {
      title: 'Cost by group',
      description:
        'What each group of units cost and produced, with every group counting the groups inside it.',
    },
    'batch-performance': {
      title: 'Batch performance',
      description:
        'One row per batch: mortality, feed conversion, weight, cost to date and cost per animal. Rank batches and cages against each other.',
    },
    mortality: {
      title: 'Mortality',
      description:
        'Deaths by batch, group, unit, stage, cause or month, highest first. See where the losses are.',
    },
    feed: {
      title: 'Feed used',
      description:
        'Feed given by product, group, unit, batch or month, in kilograms and cost, with the cost per kilogram.',
    },
    'harvest-output': {
      title: 'Harvest and produce',
      description:
        'What left the batches into stock: harvested animals and collected produce, with their cost and cost per unit.',
    },
    'feed-projection': {
      title: 'Feed projection',
      description:
        'The feed your open batches will need over the next 30 days to a year, or to the end of their cycle: by batch, by batch and stage, or by feed, with what is in stock and what to buy.',
    },
  },
  filters: {
    farm: 'Farm',
    from: 'From',
    to: 'To',
    group: 'Group',
    species: 'Species',
    status: 'Status',
    groupBy: 'Group by',
    period: 'Period',
  },
  presets: {
    last7: 'Last 7 days',
    last30: 'Last 30 days',
    thisMonth: 'This month',
    lastMonth: 'Last month',
    thisYear: 'This year',
  },
  status: {
    open: 'Open',
    closed: 'Closed',
  },
  groupBy: {
    batch: 'Batch',
    group: 'Group',
    unit: 'Unit',
    stage: 'Stage',
    cause: 'Cause',
    month: 'Month',
    product: 'Product',
  },
  run: 'Show report',
  total: 'Total',
  noData: 'Nothing to show for these filters.',
  excelError: 'The Excel file could not be made. Try again.',
  printedBy: 'Printed by',
  printedOn: 'Printed on',
  columns: {
    units: 'Units',
    batches: 'Open batches',
    animals_alive: 'Alive now',
    feed_cost: 'Feed',
    other_input_cost: 'Medicine and other',
    expense_cost: 'Other costs',
    total_cost: 'Total cost',
    cost_per_unit: 'Cost per unit',
    deaths: 'Deaths',
    harvest_animals: 'Harvested',
    harvest_quantity: 'Harvest quantity',
    fcr: 'FCR',
    batch: 'Batch',
    species: 'Species',
    group: 'Group',
    unit: 'Unit',
    stage: 'Stage',
    start: 'Started',
    days: 'Days',
    stocked: 'Stocked',
    alive: 'Alive',
    mortality_pct: 'Mortality %',
    weight_g: 'Avg weight (g)',
    feed_kg: 'Feed (kg)',
    cost: 'Cost',
    cost_per_stocked: 'Cost per animal stocked',
    harvested: 'Harvested',
    share: 'Share of all deaths',
    product: 'Feed',
    quantity: 'Quantity',
    kg: 'Feed (kg)',
    cost_per_kg: 'Cost per kg',
    feedings: 'Feeding days',
    type: 'Type',
    animals: 'Animals harvested',
    weight_now_g: 'Weight now (g)',
    weight_end_g: 'Weight at end (g)',
    growth: 'Growth from',
    gain_kg: 'Weight gain (kg)',
    note: 'Note',
    weight_from: 'Start weight (g)',
    weight_to: 'End weight (g)',
    rate_pct: 'Average feeding rate %',
    feeds: 'Feed',
    on_hand_kg: 'In stock (kg)',
    runs_out: 'Runs out',
    short_kg: 'To buy (kg)',
    units_short: 'To buy (units)',
    rate_per_kg: 'Cost per kg',
    buy_cost: 'Value to buy',
  },
  notes: {
    'group-cost': [
      'Each group counts everything in the groups beneath it. Costs, deaths and harvests belong to the unit they were recorded for.',
      'Open batches and Alive now are as of now, whatever the dates. Feed conversion (FCR) belongs to the unit the batch is in now.',
    ],
    'batch-performance': [
      "Lists the batches that ran at any time in the dates. Cost, deaths, feed and feed conversion are lifetime-to-date figures, from the batch's start to the To date, not only the dates chosen.",
      'Cost is the feed, medicine and other costs charged to the batch. Average weight is the last weight sample, or the opening weight when none was taken. The total FCR counts only batches with weights.',
    ],
    mortality: [
      "Deaths recorded in the dates, highest first (by month in date order). A death belongs to the unit it was recorded for. How much of a loss was beyond the stage allowance is on each batch's Stages tab.",
    ],
    feed: [
      "Quantity is in the feed product's own unit. Feed (kg) counts feed whose unit has a mass equivalence on Measurement Units; other feed shows quantity and cost but no kilograms.",
      'Feeding days counts each batch and day once. Feed belongs to the unit it was recorded for. Cost is the stock cost of what was issued.',
    ],
    'harvest-output': [
      'What left the batches into stock in the dates, by product, with the cost it carried. Cost per unit is the cost of one unit of the product, such as one kg or one egg.',
      'There is no total row because products are in different units. A harvest or collection belongs to the unit it was recorded for.',
    ],
    'feed-projection': [
      "Looks ahead from today at the farm's open batches, so From and To do not apply. The feed comes from the feeding table of each batch's species template, at the weight the batch is expected to have each day.",
      "Growth follows the batch's own weighings when it has two taken 5 to 45 days apart (Weighings); otherwise it follows the template (Template). Deaths follow the template's normal mortality, not the batch's real deaths.",
      'Expected FCR is the feed divided by the weight gained: a result of the projection, not a target. The feeding rate is an average over the days shown, so it is lower for a longer period.',
      "In stock is the balance of the farm's cost center, for feeds with a mass unit. Cost uses the recent cost per kg of each feed. Batches that cannot be projected are listed with the reason.",
    ],
  },
  summary: 'Summary',
  page: 'Page',
  preparedBy: 'Prepared by',
  verifiedBy: 'Verified by',
  approvedBy: 'Approved by',
  signature: 'Signature',
  periods: {
    '30': 'Next 30 days',
    '60': 'Next 60 days',
    '90': 'Next 90 days',
    '180': 'Next 6 months',
    '270': 'Next 9 months',
    '365': 'Next 12 months',
    cycle: 'Whole cycle',
  },
};

export default reports;
