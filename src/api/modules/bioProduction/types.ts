// Port of the live-repo Bio Farming types: bioProduction/types.ts (masters),
// batches/batchTypes.ts, batches/batchConstants.ts, rounds/roundTypes.ts,
// dashboard/dashboardTypes.ts and reports/reportTypes.ts. Also the response shapes web declares
// inside its components (FeedProjection, UnitEnvironment, WriteOffDialog, MergeDialog,
// MeasurementTrend, WeightCheckHint, WeightsTable, usePagedBatchList, TrendCard, RoundForm) and
// the request bodies its forms and dialogs send. Field names are the backend's.

// ---------- Shared ----------

export type BioStatus = 'active' | 'inactive';

/** What every bio list answers (Laravel paginator; web reads `data` and `total`). */
export type BioPage<T> = {
  data: T[];
  total?: number;
  current_page?: number;
  last_page?: number;
  per_page?: number;
  next_page_url?: string | null;
};

/** Web crud getList: page (default 1), limit (default 10), keyword and the list's filters. */
export type BioListParams = {
  page?: number;
  limit?: number;
  keyword?: string;
} & Record<string, unknown>;

export type BioMessage = { message: string };

/** A record line the server refused (`row_errors`); nothing of the record is then saved. */
export type BioRowError = { batch_id: number; message: string };

/** The measurement record's refusals name the production unit instead of the batch. */
export type BioUnitRowError = { unit_id: number; message: string };

/** A daily record delete the server refused: the lines it could not reverse (web RoundListItem). */
export type RoundDeleteRowError = { unit: string | null; batchNo: string; message: string };

// ---------- Masters (web bioProduction/types.ts) ----------

export type BioFarm = {
  id: number;
  name: string;
  address?: string | null;
  status: BioStatus;
  cost_center_id?: number | null;
  cost_center?: { id: number; name: string; type?: string } | null;
  production_units_count?: number;
  users?: { id: number; name: string; email?: string }[];
  input_categories?: { id: number; name: string }[];
  output_categories?: { id: number; name: string }[];
};

export type BioUnitGroup = {
  id: number;
  farm_id: number;
  parent_id?: number | null;
  name: string;
  code?: string | null;
  description?: string | null;
  status: BioStatus;
  /** The full path, e.g. "Line 3 › Group 1". */
  path: string;
  depth: number;
  units_count?: number;
  children_count?: number;
  farm?: { id: number; name: string } | null;
};

export type BioUnitType = 'pond' | 'cage' | 'tank' | 'house' | 'pen';

export type BioProductionUnit = {
  id: number;
  farm_id: number;
  unit_group_id?: number | null;
  unit_group?: { id: number; name: string; path?: string } | null;
  name: string;
  type: BioUnitType;
  capacity?: number | string | null;
  capacity_unit_id?: number | null;
  capacity_unit?: { id: number; name: string; symbol?: string | null } | null;
  max_batches?: number;
  open_batches?: { id: number; batchNo?: string }[];
  status: BioStatus;
  farm?: { id: number; name: string } | null;
  /**
   * What the unit is set up for; empty means anything. A species with no stages takes every
   * stage.
   */
  suitability?: { species_template_id: number; species: string; stages: string[] }[];
};

export type BioMeasurementParameter = {
  id: number;
  name: string;
  /**
   * The unit's symbol, kept beside the link to it; text only for a unit typed in before units
   * were chosen from the list.
   */
  unit_label?: string | null;
  measurement_unit_id?: number | null;
  measurement_unit?: { id: number; name: string; symbol: string } | null;
  unit_types?: BioUnitType[] | null;
  decimals: number;
  watch_min?: number | null;
  watch_max?: number | null;
  critical_min?: number | null;
  critical_max?: number | null;
  status: BioStatus;
  sort_order?: number;
};

export type MeasurementStatus = 'ok' | 'watch' | 'critical';

/** Recurring work a stage calls for, such as a net change every so many days. */
export type BioStageActivity = {
  id?: number;
  name: string;
  frequency_days: number | string;
  grace_days?: number | string | null;
  /** The kinds of unit it applies to; none means every unit. */
  unit_types?: string[] | null;
};

export type BioSpeciesTemplateStage = {
  id?: number;
  activities?: BioStageActivity[];
  name: string;
  sequence?: number;
  purpose: 'consumable' | 'bearer';
  expected_duration_days?: number | null;
  entry_weight_g?: number | string | null;
  target_weight_g?: number | string | null;
  normal_mortality_pct?: number | string | null;
  useful_life_days?: number | null;
  salvage_value_per_head?: number | string | null;
};

/**
 * A row of the feeding table by animal weight; weights are in the template's unit on the form and
 * grams from the server.
 */
export type BioFeedingBand = {
  from_weight_g: number | string | null;
  to_weight_g: number | string | null;
  rate_start_pct: number | string | null;
  rate_end_pct?: number | string | null;
  feed_products?: { product_id: number; share_pct?: number | string | null }[];
  feeds?: {
    product_id: number;
    share_pct: number;
    product?: { id: number; name: string } | null;
  }[];
  feed_items?: any[];
};

export type BioSpeciesTemplateProduct = {
  id: number;
  item_name: string;
  brand?: string | null;
  model?: string | null;
  specifications?: string | null;
  sku?: string | null;
};

export type BioSpeciesTemplate = {
  id: number;
  name: string;
  description?: string | null;
  tracking_mode: 'batch' | 'individual';
  count_label?: string;
  weight_unit?: 'g' | 'kg';
  feeding_bands?: BioFeedingBand[] | null;
  status: BioStatus;
  stages_count?: number;
  stages?: BioSpeciesTemplateStage[];
  products?: BioSpeciesTemplateProduct[];
  products_count?: number;
};

// ---------- Master request bodies (web master forms) ----------

/**
 * FarmForm: `cost_center_id` is sent only on create with "adopt an existing cost center"; without
 * it the server creates one. The server refuses to change the cost center later.
 */
export type BioFarmPayload = {
  name: string;
  address?: string | null;
  status: BioStatus;
  user_ids: number[];
  input_category_ids: number[];
  output_category_ids: number[];
  cost_center_id?: number | null;
};

export type BioUnitGroupPayload = {
  farm_id: number;
  parent_id: number | null;
  name: string;
  code?: string | null;
  description?: string | null;
  status: BioStatus;
};

export type BioUnitSuitabilityPayload = { species_template_id: number; stages: string[] };

export type BioProductionUnitPayload = {
  farm_id: number;
  unit_group_id: number | null;
  name: string;
  type: BioUnitType;
  capacity?: number | null;
  capacity_unit_id?: number | null;
  max_batches: number;
  status: BioStatus;
  suitability: BioUnitSuitabilityPayload[];
};

/** BulkUnitsForm: units named prefix + from … to. */
export type BioBulkUnitsPayload = {
  farm_id: number;
  unit_group_id: number | null;
  type: BioUnitType;
  prefix: string;
  from: number;
  to: number;
  capacity?: number | null;
  capacity_unit_id?: number | null;
  max_batches: number;
};

/** ProductionUnits "move to group": null takes the units out of any group. */
export type BioMoveToGroupPayload = { unit_ids: number[]; unit_group_id: number | null };

/** ParameterForm: an empty limit is sent as null. */
export type BioMeasurementParameterPayload = {
  name: string;
  unit_types: BioUnitType[];
  decimals: number;
  status: BioStatus;
  measurement_unit_id: number | null;
  watch_min: number | null;
  watch_max: number | null;
  critical_min: number | null;
  critical_max: number | null;
};

/** SpeciesTemplateForm payload(): weights in grams, products as ids. */
export type BioSpeciesTemplatePayload = {
  name: string;
  description?: string | null;
  tracking_mode: 'batch' | 'individual';
  count_label?: string | null;
  weight_unit: 'g' | 'kg';
  status: BioStatus;
  stages: (BioSpeciesTemplateStage & {
    entry_weight_g: number | null;
    target_weight_g: number | null;
  })[];
  feeding_bands: {
    from_weight_g: number;
    to_weight_g: number;
    rate_start_pct: number;
    rate_end_pct: number | null;
    feed_products: { product_id: number; share_pct: number | null }[];
  }[];
  product_ids: number[];
};

/** Web crud update: PUT /{id} with the id inside the body as well. */
export type WithId<T> = T & { id: number };

/** UnitEnvironment: a unit's parameters with their latest reading and series. */
export type BioEnvironmentParameter = BioMeasurementParameter & {
  latest: { value: number; measured_at: string; status: MeasurementStatus } | null;
  readings_count: number;
  out_of_range: number;
  series: { measured_at: string; value: number }[];
};

export type BioUnitEnvironment = {
  unit: { id: number; name: string; type: string };
  days: number;
  parameters: BioEnvironmentParameter[];
};

// ---------- Batches (web batches/batchTypes.ts) ----------

/** The reserved "Biological Assets (WIP)" ledger the back end accrues batch cost in. */
export const BIO_WIP_LEDGER_ID = 6;

export type BioInputType = 'feed' | 'medication' | 'other';

export type BatchStatus = 'on progress' | 'closed';

export type BatchStage = {
  id: number;
  name: string;
  sequence: number;
  purpose: 'consumable' | 'bearer';
  normal_mortality_pct: number | string | null;
  start_date: string;
  end_date: string | null;
  opening_quantity: number;
  closing_quantity: number | null;
  opening_avg_weight_g: number | string | null;
  closing_avg_weight_g: number | string | null;
  mortality_quantity: number;
  mortality_pct: number | null;
  abnormal_mortality_quantity: number | null;
  useful_life_days?: number | null;
  salvage_value_per_head?: number | string | null;
};

export type BatchCosts = {
  total: number;
  written_off: number;
  harvested: number;
  collected: number;
  wip_balance: number;
  per_unit: number | null;
  by_stage: Record<string, number>;
  carried_in?: number;
  carried_out?: number;
};

/**
 * A batch dissolved into another on the same stage: its animals, and the cost it carried (money
 * users only), moved across on a date.
 */
export type BatchMerge = {
  id: number;
  from_batch_id: number;
  into_batch_id: number;
  merge_date: string;
  quantity: number;
  cost_amount?: number | string;
  dissolved?: boolean;
  new_batch?: boolean;
  from_batch?: { id: number; batchNo: string };
  into_batch?: { id: number; batchNo: string };
};

export type BatchHarvest = {
  id: number;
  harvest_date: string;
  quantity: number;
  product_id: number;
  store_id: number;
  product_quantity: number | string;
  cost_amount: number | string;
  cost_per_unit: number | null;
  remarks: string | null;
  product?: { id: number; item_name: string; name?: string };
  store?: { id: number; name: string };
};

export type Batch = {
  id: number;
  batchNo: string;
  status: BatchStatus;
  species_template_id: number;
  farm_id: number;
  production_unit_id: number;
  start_date: string;
  end_date: string | null;
  initial_quantity: number;
  current_quantity: number;
  remarks: string | null;
  species_template?: {
    id: number;
    name: string;
    count_label?: string;
    weight_unit?: 'g' | 'kg';
  };
  farm?: { id: number; name: string; cost_center?: { id: number; name: string } | null };
  production_unit?: { id: number; name: string; type: string };
  current_stage?: BatchStage | null;
  stages?: BatchStage[];
  unit_transfers?: {
    id: number;
    transfer_date: string;
    remarks: string | null;
    from_unit?: { name: string };
    to_unit?: { name: string };
  }[];
  weight_samplings?: {
    id: number;
    sample_date: string;
    sample_size: number;
    average_weight_g: number | string;
    remarks: string | null;
  }[];
  mortality_writeoffs?: {
    id: number;
    writeoff_date: string;
    kind: 'abnormal' | 'residual';
    quantity: number;
    cost_per_fish: number | string;
    amount: number | string;
  }[];
  harvests?: BatchHarvest[];
  merges_in?: BatchMerge[];
  merges_out?: BatchMerge[];
  costs?: BatchCosts;
};

export type MergePreviewTarget = {
  id: number | null;
  batchNo: string | null;
  new: boolean;
  unit: string | null;
  quantity: number;
  current_quantity: number;
  weight_g: number | null;
  merged_weight_g: number | null;
  total_quantity: number;
  gap_pct: number | null;
  warning: boolean;
  cost_amount?: number;
  cost_per_fish_after?: number | null;
};

export type MergePreview = {
  from: { id: number; batchNo: string; quantity: number; weight_g: number | null };
  stage: string;
  moving: number;
  remaining: number;
  targets: MergePreviewTarget[];
  warning: boolean;
  gap_limit_pct: number;
  cost_amount?: number;
};

/** MergeDialog: an open batch on the same stage the batch can merge into. */
export type MergeTarget = {
  id: number;
  batchNo: string;
  unit: string | null;
  current_quantity: number;
  stage: string | null;
};

export type BatchProduce = {
  id: number;
  collection_date: string;
  product_quantity: number | string;
  running_cost_amount: number | string;
  depreciation_amount: number | string;
  cost_amount: number | string;
  cost_per_unit: number | null;
  remarks: string | null;
  product_id: number;
  store_id: number;
  product?: { id: number; item_name: string; name?: string };
  store?: { id: number; name: string };
  batch_stage?: { id: number; name: string };
};

export type ProduceCostPreview = {
  running_cost: number;
  depreciation: number;
  cost: number;
  carrying_value: number;
  days: number;
  days_left: number | null;
  last_collection_date: string | null;
};

export type BatchExpense = {
  id: number;
  expense_date: string;
  quantity: number | string;
  rate: number | string;
  amount: number | string;
  remarks: string | null;
  ledger?: { name: string };
};

export type BatchMortality = {
  id: number;
  event_date: string;
  quantity: number;
  cause: string | null;
  remarks: string | null;
  batch_stage_id: number;
  /** The daily record the loss belongs to, where it is corrected. */
  daily_record_id?: number | null;
  daily_record?: { id: number; recordNo: string; lines_count: number } | null;
};

export type BatchInput = {
  id: number;
  daily_record_id?: number | null;
  recordNo?: string | null;
  /** How many lines the record holds; more than one means it is corrected on Daily Records. */
  record_lines?: number | null;
  event_date: string;
  type: BioInputType;
  reason: string | null;
  remarks: string | null;
  stage?: { name: string };
  store?: { id?: number; name: string };
  consumptionNo?: string;
  cost: number;
  items: {
    product?: { id?: number; item_name?: string; name?: string };
    quantity: number;
    measurement_unit?: { id?: number; symbol?: string; name?: string };
    rate: number;
  }[];
};

export type FcrRow = {
  feed_kg: number;
  gain_kg: number | null;
  fcr: number | null;
  reason?: 'no_weights';
  last_weighed_at: string | null;
  last_abw_g?: number | null;
  other_units?: string[];
};

export type BatchSummary = {
  costs: BatchCosts;
  categories: {
    group: 'input' | 'ledger' | 'merge';
    key: string;
    name: string | null;
    amount: number;
    entries?: number;
  }[];
  by_stage: {
    stage_id: number;
    name: string;
    start_date: string;
    end_date: string | null;
    inputs: number;
    other: number;
    total: number;
  }[];
  inputs: {
    type: BioInputType;
    product_id: number;
    product: string | null;
    unit: string | null;
    quantity: number;
    cost: number;
    rate: number | null;
    applications: number;
    first_date: string | null;
    last_date: string | null;
  }[];
  outputs: {
    harvests: { product: string; animals: number; quantity: number; cost: number }[];
    produce: { product: string; quantity: number; cost: number; depreciation: number }[];
  };
  animals: {
    initial: number;
    alive: number;
    died: number;
    mortality_pct: number | null;
    written_off: number;
    harvested: number;
  };
  days: number;
  /**
   * What the stage calls for (a net change, say), where it stands for the cage the batch is in;
   * empty for a closed batch.
   */
  activities: {
    activity_id: number;
    activity: string;
    unit: string | null;
    frequency_days: number;
    last_done: string | null;
    due_date: string;
    days_until_due: number;
    over_days: number;
    never: boolean;
    severity: 'watch' | 'critical' | null;
  }[];
  environment: {
    parameter_id: number;
    name: string;
    unit_label: string | null;
    decimals: number;
    readings: number;
    average: number;
    min: number;
    max: number;
    out_of_range: number;
  }[];
  fcr: { batch: FcrRow | null; stages: (FcrRow & { stage_id: number; stage: string })[] };
  deaths_by_stage: {
    stage_id: number;
    name: string;
    start_date: string;
    end_date: string | null;
    opening_quantity: number | null;
    died: number;
    mortality_pct: number | null;
  }[];
  fcr_trend: { date: string; fcr: number | null; feed_kg: number; gain_kg: number }[];
  feed_trend: { days: { date: string; kg: number; cost: number }[]; other_units: string[] };
};

/** usePagedBatchList: one page of a batch's inputs, costs, mortality or produce. */
export type PagedBatchList<T> = {
  data: T[];
  total: number;
  current_page: number;
  per_page: number;
  /** Totals that ride along with a page (total_cost, total_amount, total_quantity, ...). */
  [extra: string]: any;
};

/** WriteOffDialog: what writing off the abnormal deaths would post. */
export type WriteOffPreview = {
  quantity: number;
  wip_balance: number;
  cost_per_fish: number;
  amount: number;
  stages: { batch_stage_id: number; name: string; quantity: number; amount: number }[];
};

/** MeasurementTrend: one parameter's readings over the batch's life. */
export type BatchMeasurementTrend = {
  parameter: {
    id: number;
    name: string;
    unit_label: string | null;
    decimals: number;
    watch_min: number | null;
    watch_max: number | null;
    critical_min: number | null;
    critical_max: number | null;
  };
  points: {
    measured_at: string;
    value: number;
    unit_id: number;
    unit: string | null;
    status: MeasurementStatus;
  }[];
  stages: { name: string; start_date: string }[];
};

/** WeightsTable: how many warnings each weighing carries, keyed by weighing id. */
export type BatchWeightChecks = { warnings: Record<string, number> };

export type WeightCheckSnapshot = {
  weight_now_g: number;
  feed_kg: number;
  gain_kg: number;
  fcr: number | null;
  growth: 'actual' | 'template';
  overdue: boolean;
};

export type WeightCheckFlag = { code: string; severity: 'warning' | 'info'; [key: string]: any };

/** WeightCheckHint: the feed projection with and without a weight, and what to look at. */
export type WeightCheck = {
  available: boolean;
  reason?: string;
  stage?: string | null;
  target_weight_g?: number | null;
  expected_weight_g?: number | null;
  before: WeightCheckSnapshot;
  after: WeightCheckSnapshot;
  flags: WeightCheckFlag[];
  warnings: number;
};

export type WeightCheckParams = {
  id: number;
  /** In grams. */
  average_weight_g: number;
  sample_date?: string;
  sample_size?: number;
  /** A weighing already saved, to see what it did. */
  sample_id?: number;
};

// ---------- Batch request bodies (web BatchForm and batches/dialogs) ----------

/** BatchForm: the weight in grams; the response carries the new batch's id. */
export type BatchPayload = {
  farm_id: number;
  species_template_id: number;
  species_template_stage_id?: number | null;
  production_unit_id: number;
  start_date: string;
  initial_quantity: number;
  average_weight_g: number | null;
  remarks?: string | null;
};

export type BatchCreated = BioMessage & { id: number };

/** EditDialog: batchServices.update, PUT /batches/{id} with the id in the body (web crud). */
export type BatchUpdatePayload = { id: number; start_date: string; remarks?: string | null };

export type AdvanceStagePayload = {
  date: string;
  production_unit_id?: number | null;
  average_weight_g?: number | null;
  quantity?: number | null;
  remarks?: string | null;
};

export type CorrectOpeningPayload = { initial_quantity: number; average_weight_g?: number | null };

/** MergeDialog: an existing batch (into_batch_id) or a new batch in a unit (new_unit_id). */
export type MergeTargetLine = {
  into_batch_id?: number;
  new_unit_id?: number;
  /** Left out on the one line that takes all the rest (web MergeDialog). */
  quantity?: number;
  into_weight_g?: number | null;
};

export type MergePreviewPayload = {
  date?: string;
  from_weight_g?: number | null;
  targets: MergeTargetLine[];
};

export type MergePayload = {
  date: string;
  remarks?: string;
  from_weight_g?: number | null;
  targets: MergeTargetLine[];
  confirm_weight_gap?: boolean;
};

export type StageDatePayload = { start_date: string; average_weight_g: number | null };

export type TransferPayload = {
  to_unit_id: number;
  transfer_date: string;
  remarks?: string | null;
};

export type MortalityPayload = {
  event_date: string;
  quantity: number;
  cause?: string | null;
  remarks?: string | null;
};

export type WeightSamplingPayload = {
  sample_date: string;
  sample_size: number;
  /** In grams. */
  average_weight_g: number;
  remarks?: string | null;
};

export type InputPayload = {
  event_date: string;
  type: BioInputType;
  reason?: string | null;
  remarks?: string | null;
  store_id: number;
  items: { product_id: number; measurement_unit_id: number; quantity: number }[];
};

export type ExpensePayload = {
  expense_date: string;
  ledger_id: number;
  quantity: number;
  rate: number;
  remarks?: string | null;
};

export type WriteOffPayload = { date: string; loss_ledger_id: number };

export type HarvestPayload = {
  harvest_date: string;
  quantity: number;
  product_id: number;
  store_id: number;
  product_quantity: number;
  remarks?: string | null;
};

export type ProducePayload = {
  collection_date: string;
  product_id: number;
  store_id: number;
  product_quantity: number;
  remarks?: string | null;
};

export type ClosePayload = { date: string; loss_ledger_id?: number | null };

// ---------- Daily records (web rounds/roundTypes.ts) ----------

export type RoundMode =
  | 'feeding'
  | 'mortality'
  | 'weighing'
  | 'cost'
  | 'harvest'
  | 'produce'
  | 'measurement'
  | 'activity';

/**
 * The kinds of record entered against batches; a measurement record is entered against
 * production units instead.
 */
export type BatchRoundMode = Exclude<RoundMode, 'measurement' | 'activity'>;

/** A recurring activity of a batch's stage: when it was last done in the cage and when it falls due. */
export type RoundDueActivity = {
  activity_id: number;
  activity: string;
  frequency_days: number;
  last_done: string | null;
  due_date: string;
  over_days: number;
  never: boolean;
  severity: 'watch' | 'critical' | null;
};

/** An open batch, as offered when choosing the production unit to record against. */
export type RoundBatchRow = {
  batch_id: number;
  batchNo: string;
  unit: { id: number; name: string; type: string };
  stage: { id: number; name: string } | null;
  current_quantity: number;
  species: { name: string; count_label: string; weight_unit?: 'g' | 'kg' };
  /** For a round of activities: what the batch's stage calls for, and where each stands. */
  activities?: RoundDueActivity[];
};

export type RoundLine = {
  batch_id: number;
  batchNo: string;
  unit: { id: number; name: string } | null;
  stage: { id: number; name: string } | null;
  quantity?: number | string | null;
  cost?: number | string | null;
  cause?: string | null;
  sample_size?: number | null;
  average_weight_g?: number | null;
  weight_unit?: 'g' | 'kg';
  /**
   * For a weighing: the saved weighing, its date, what the species counts animals as and
   * whether the batch is still open.
   */
  sample_id?: number;
  sample_date?: string;
  count_label?: string | null;
  batch_open?: boolean;
  warnings?: number;
  rate?: number | string | null;
  amount?: number | string | null;
  product_quantity?: number | string | null;
  /** For a measurement record: what was measured, and how the value stands against its limits. */
  parameter?: { id: number; name: string; unit_label?: string | null; decimals?: number };
  value?: number;
  status?: MeasurementStatus;
  measured_at?: string;
  /** For an activity record: which activity of the stage was done. */
  activity?: string;
  activity_id?: number;
  remarks?: string | null;
};

export type RoundRecord = {
  id: number;
  recordNo: string;
  kind: RoundMode;
  record_date: string;
  farm?: { id: number; name: string };
  input_type?: BioInputType | null;
  reason?: string | null;
  cause?: string | null;
  store?: { id: number; name: string } | null;
  product?: { id: number; name: string } | null;
  measurement_unit?: { id: number; name: string; symbol?: string } | null;
  lines_count: number;
  total_quantity?: number | string | null;
  creator?: { id: number; name: string } | null;
  ledger?: { id: number; name: string } | null;
  rate?: number | string | null;
  /** The payment made when the record was saved, for a cost record that was paid. */
  payment?: {
    id: number;
    voucherNo: string;
    reference?: string | null;
    credit_ledger?: { id: number; name: string } | null;
  } | null;
  /** On the list: the payment this cost record made, if any. */
  paymentNo?: string | null;
  lines?: RoundLine[];
};

/** A line of the record being built: the batch chosen and what was typed against it. */
export type RoundDraftLine = {
  row: RoundBatchRow;
  quantity?: string;
  cause?: string;
  sample_size?: string;
  average_weight_g?: string;
  /** A rate for this line alone, when it differs from the record's. */
  rate?: string;
  /** For a harvest: how much of the product these animals gave. */
  product_quantity?: string;
};

/** RoundRecords list filters (web adds the kind to every request). */
export type RoundListParams = BioListParams & {
  kind: RoundMode;
  farm_id?: number;
  from?: string;
  to?: string;
};

/** GET /rounds/batches: `kind` 'produce' (bearer batches) or 'activity' (due activities). */
export type RoundBatchesParams = { kind?: 'produce' | 'activity'; product_id?: number };

/** The saved record's message; a paid cost record adds the payment number. */
export type RoundSaved = BioMessage & { id?: number; paymentNo?: string | null };

// RoundForm buildPayload(): one body per kind.
export type FeedingRoundPayload = {
  farm_id: number;
  event_date: string;
  type: BioInputType;
  /** Only for medication. */
  reason?: string;
  store_id: number;
  product_id: number;
  measurement_unit_id: number;
  entries: { batch_id: number; quantity: number }[];
};

export type MortalityRoundPayload = {
  farm_id: number;
  event_date: string;
  cause?: string;
  entries: { batch_id: number; quantity: number; cause?: string }[];
};

export type WeighingRoundPayload = {
  farm_id: number;
  sample_date: string;
  /** average_weight_g in grams. */
  entries: { batch_id: number; sample_size: number; average_weight_g: number }[];
};

export type HarvestRoundPayload = {
  farm_id: number;
  harvest_date: string;
  product_id: number;
  store_id: number;
  reason?: string;
  entries: { batch_id: number; quantity: number; product_quantity: number }[];
};

export type ProduceRoundPayload = {
  farm_id: number;
  collection_date: string;
  product_id: number;
  store_id: number;
  reason?: string;
  entries: { batch_id: number; quantity: number }[];
};

/** `pay_now` posts a payment from `pay_from_ledger_id` as the record is saved. */
export type CostRoundPayload = {
  farm_id: number;
  expense_date: string;
  ledger_id: number;
  rate: number;
  reason?: string;
  entries: { batch_id: number; quantity: number; rate?: number }[];
  pay_now?: true;
  pay_from_ledger_id?: number;
  payment_reference?: string;
};

/** MeasurementForm: readings per production unit. */
export type MeasurementRoundPayload = {
  farm_id: number;
  measured_at: string;
  reason?: string;
  entries: { unit_id: number; readings: { parameter_id: number; value: number }[] }[];
};

/** ActivityForm: the stage activities done, per batch. */
export type ActivityRoundPayload = {
  farm_id: number;
  event_date: string;
  entries: { batch_id: number; activity_id: number; remarks?: string }[];
};

/** RoundForm "spread": how an amount would be shared over the open batches; nothing is saved. */
export type SpreadCostPayload = {
  farm_id: number;
  unit_group_ids: number[];
  unit_ids: number[];
  expense_date: string;
  amount: number;
  basis: 'equal' | 'animals' | 'biomass' | 'feed';
  feed_days: number | null;
};

export type SpreadCostResult = { rows: { batch_id: number; amount: number }[]; total: number };

// ---------- Feed projection (web FeedProjection.tsx) ----------

/** A look-ahead in days, or to the end of each batch's cycle. */
export type FeedHorizon = number | 'cycle';

export type FeedProjectionData = {
  days: number;
  from: string;
  to: string;
  total_kg: number;
  cycle?: boolean;
  gain_kg?: number;
  fcr?: number | null;
  total_cost: number | null;
  buy_cost?: number | null;
  feeds: {
    key: string;
    name: string | null;
    kg: number;
    cost: number | null;
    rate_per_kg: number | null;
    on_hand_kg: number | null;
    runs_out: string | null;
    short_kg: number | null;
    unit: string | null;
    units_needed: number | null;
    units_short: number | null;
    buy_cost?: number | null;
  }[];
  weeks: { week: string; feeds: Record<string, number> }[];
  batches: {
    batch_id: number;
    feed_kg: number;
    gain_kg: number;
    fcr: number | null;
    growth: 'actual' | 'template';
    weight_now_g: number;
    overdue: boolean;
    stages: {
      stage: string;
      feeds: { key: string; name: string | null; share_pct: number }[];
      rate_pct: number | null;
      days: number;
      kg: number;
      weight_from_g: number | null;
      weight_to_g: number | null;
    }[];
  }[];
  skipped: { batch_id: number; reason: 'no_plan' | 'no_weight' | 'no_table' }[];
  batch_count?: number;
};

// ---------- Dashboard (web dashboard/dashboardTypes.ts) ----------

export type AlertSeverity = 'ok' | 'watch' | 'critical';

export type ConditionAlert = {
  kind: 'reading' | 'unmeasured';
  farm?: string | null;
  severity: AlertSeverity;
  unit_id: number;
  unit: string;
  unit_type: string;
  parameter?: string;
  unit_label?: string | null;
  decimals?: number;
  value?: number;
  measured_at?: string;
  last_measured_at?: string | null;
  days?: number | null;
};

export type MortalityAlert = {
  farm?: string | null;
  batch_id: number;
  batchNo: string;
  unit: string;
  stage: string;
  abnormal: number;
  died: number;
  opening: number;
  allowed_pct: number;
  severity: AlertSeverity;
};

export type FeedingAlert = {
  farm?: string | null;
  batch_id: number;
  batchNo: string;
  unit: string;
  stage: string | null;
  days: number;
  never: boolean;
  severity: AlertSeverity;
};

export type StageAlert = {
  farm?: string | null;
  batch_id: number;
  batchNo: string;
  unit: string;
  stage: string;
  expected_days: number;
  over_days: number;
  severity: AlertSeverity;
};

/** Recurring stage work (a net change, say) that is overdue for a batch's cage. */
export type ActivityAlert = {
  farm?: string | null;
  batch_id: number;
  batchNo: string;
  unit: string;
  stage: string;
  activity: string;
  frequency_days: number;
  last_done: string | null;
  due_date: string;
  over_days: number;
  never: boolean;
  severity: AlertSeverity;
};

export type BioDashboard = {
  farms: { id: number; name: string }[];
  generated_at: string;
  range: { from: string; to: string };
  summary: {
    open_batches: number;
    animals_alive: number;
    biomass: { kg: number; weighed: number; estimated: number; unknown: number };
    units_total: number;
    units_in_use: number;
    wip_balance: number;
    mortality: { current: number; previous: number };
    feed_cost: { current: number; previous: number };
    fcr: {
      current: {
        value: number | null;
        feed_kg: number;
        gain_kg: number;
        batches: number;
        without_weights: number;
      };
      previous: number | null;
    };
    harvest: { animals: number; quantity: number; cost: number };
    produce: { product: string; quantity: number }[];
  };
  occupancy: { type: string; total: number; in_use: number }[];
  alerts: {
    conditions: ConditionAlert[];
    mortality: MortalityAlert[];
    feeding: FeedingAlert[];
    stages: StageAlert[];
    activities: ActivityAlert[];
  };
  activity: {
    id: number;
    recordNo: string;
    kind: string;
    farm?: string | null;
    record_date: string;
    lines_count: number;
    creator: string | null;
  }[];
};

/** BioDashboard: farm_ids '1,2' (empty = every farm the user may see), from/to date-times. */
export type BioDashboardParams = { farm_ids: string; from: string; to: string };

export type TrendGrouping = 'day' | 'week' | 'month' | 'year';
export type TrendMetric = 'deaths' | 'feed' | 'readings' | 'output' | 'fcr';

export type TrendPeriod = {
  period: string;
  [series: string]: string | number | null;
};

export type BioTrendParams = BioDashboardParams & {
  metric: TrendMetric;
  aggregate_by: TrendGrouping;
};

export type BioDashboardFeedProjectionParams = { farm_ids: string; days: FeedHorizon };

// ---------- Reports (web reports/reportTypes.ts) ----------

export type BioReportId =
  'group-cost' | 'batch-performance' | 'mortality' | 'feed' | 'harvest-output' | 'feed-projection';

export type ReportColumnType = 'text' | 'integer' | 'decimal' | 'money' | 'percent';

export type ReportColumn = { key: string; label: string; type: ReportColumnType };

/** What the server returns for every report: one shape, read by the screen, the PDF and Excel. */
export type ReportTable = {
  title: string;
  filters: Record<string, string>;
  columns: ReportColumn[];
  rows: Record<string, any>[];
  totals: Record<string, any> | null;
  notes: string[];
};

export type ReportFilters = {
  farm_id: number | string;
  from: string;
  to: string;
  group_id?: number | string;
  species_template_id?: number | string;
  status?: string;
  group_by?: string;
  days?: string;
};

/** Which of the optional filters a report offers, and the groupings it can be read by. */
export type ReportDefinition = {
  id: BioReportId;
  filters: ('group' | 'species' | 'status')[];
  groupBy?: string[];
  /** Looks ahead from today for a chosen period, so it has no From and To. */
  period?: boolean;
};

export const REPORTS: ReportDefinition[] = [
  { id: 'group-cost', filters: [] },
  { id: 'batch-performance', filters: ['group', 'species', 'status'] },
  {
    id: 'mortality',
    filters: ['group'],
    groupBy: ['batch', 'group', 'unit', 'stage', 'cause', 'month'],
  },
  { id: 'feed', filters: ['group'], groupBy: ['product', 'group', 'unit', 'batch', 'month'] },
  {
    id: 'harvest-output',
    filters: ['group'],
    groupBy: ['month', 'batch', 'group', 'unit', 'product'],
  },
  {
    id: 'feed-projection',
    filters: ['group', 'species'],
    groupBy: ['batch', 'stage', 'product'],
    period: true,
  },
];
