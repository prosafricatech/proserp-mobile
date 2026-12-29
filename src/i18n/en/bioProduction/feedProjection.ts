// Bio Farming strings: the feed projection (batch summary and dashboard).
// Read as dictionary.bioProduction.feedProjection. Owner: B4 (dashboard, reports, feed projection).
// Keep keys aligned with src/i18n/sw/bioProduction/feedProjection.ts.
const feedProjection = {
  // ---- Copied from web dictionary.bioProduction.feedProjection
  // (src/dictionaries/en/bioProduction/bioProduction.json). ----
  title: 'Feed projection',
  help: "The feed still needed over the coming days. For each day: the animals alive (less the stage's normal mortality) times their average weight, times the feeding rate for that weight from the species template's feeding table (sliding between each band's start and end rates), fed as that band's feed. The weight follows how the batch has actually grown in its recent weighings; without them it follows the template's stages. Cost uses the average cost per kilogram that feed was recently given out at.",
  nextDays: 'Next {days} days',
  period: '{from} → {to}',
  batches: '{count} open batches',
  weekOf: 'Week of {date}',
  totalFeed: 'Feed needed',
  estimatedCost: 'Estimated cost',
  feed: 'Feed',
  quantityKg: 'Quantity (kg)',
  ratePerKg: 'Cost per kg',
  cost: 'Cost',
  stage: 'Stage',
  days: 'Days',
  weight: 'Average weight',
  rate: 'Average feeding rate',
  rateHint:
    'The feeding rate is the average over the days of each stage in the period shown, as a % of the body weight of the {animals} a day. It falls as the {animals} grow, so a longer period shows a lower average.',
  unassigned: 'No feed product set',
  nothing:
    'No feed is projected. Fill in the feeding table on the species template, and make sure the batch has a starting weight.',
  overdue:
    "{count} batch(es) have stayed in their stage past its expected days; they are projected as they are now, at the stage's target weight.",
  skipped:
    'Left out: {noWeight} with no weight to start from, {noPlan} not matched to a template stage, {noTable} whose species template has no feeding table.',
  note: 'A projection, not a record: batch weights follow the recent weighings, and the stage days and mortality come from the template.',
  loadFailed: 'The feed projection could not be loaded.',
  nextMonths: '{months} months',
  wholeCycle: 'Whole cycle',
  viewQuantity: 'Quantity',
  viewAmount: 'Amount',
  amountNote:
    "Amounts use each feed's recent cost per kg; a feed with no cost history shows no amount.",
  cycleNote: 'The whole cycle runs each batch to the end of its last template stage.',
  noRateAmount: 'No recent cost for: {feeds}. They are not in the amount.',
  expectedFcr: 'Expected FCR',
  fcrCheck:
    "The projection assumes an FCR of {fcr}, which is unusual. Check the feeding table's rates and the batch's weights.",
  growthTemplate:
    "This batch has no two recent weighings, so its growth follows the template's stages. Add weight samples a few days apart to project from how it really grows.",
  growthTemplateMany:
    "{count} batch(es) have no two recent weighings, so their growth follows the template's stages.",
  inStock: 'In stock (kg)',
  runsOut: 'Runs out',
  toBuy: 'To buy',
  lasts: 'Lasts',
  runsOutWarning: 'Stock will not cover the period: {feeds}. Order before then.',
  stockNote: "Stock is what the farm's cost center holds now.",
  buyValue: 'Value to buy',

  // ---- Mobile: web hardcodes this in English (FeedProjection.tsx passes 'animals' to animalText
  // when the caller names no species label, as on the dashboard). ----
  animals: 'animals',
};

export default feedProjection;
