// Port of the shapes the live-repo Manufacturing screens read (src/components/production/). Web
// declares types only for the reports (reports/productionReportsServices.ts); the batch and BOM
// shapes below follow what the web components read and send: ProductionBatches (the work
// centers), ProductionBatchesListItem, ProductionBatchesForm / ProductionBatchesForm2 and their
// line forms, OtherExpenses (the expenses manifest), BatchOnScreen / BatchPDF, the BOM list item,
// BillOfMaterialForm with its items and alternatives, BillOfMaterialOnScreen / BillOfMaterialPDF,
// and the two production reports. Field names are the backend's.

import type { ProductOption, UnitOption } from '../processApproval/requisitions/services';

// ---------- Shared ----------

/** What every manufacturing list answers (Laravel paginator; web JumboRqList reads `data`, `total`). */
export type MfgPage<T> = {
  data: T[];
  total?: number;
  current_page?: number;
  last_page?: number;
  per_page?: number;
  from?: number | null;
  to?: number | null;
  next_page_url?: string | null;
};

/** Web JumboRqList params: page (default 1), limit (default 10) and the search keyword. */
export type MfgListParams = {
  page?: number;
  limit?: number;
  keyword?: string;
};

/** What a save or delete answers (web shows `message` in its snackbar). */
export type MfgMessage = { message: string };

/**
 * A product as a batch or BOM line carries it. The forms put the picked product option here (web
 * `productOptions.find(...)`), the server sends its own product object; both have these fields.
 * `type === 'Inventory'` decides the store, balance and rate rules; `primary_unit` and
 * `secondary_units` are the units a quantity may be entered in.
 */
export type MfgProduct = ProductOption;

/** A product unit as a line's unit picker lists it (web `combinedUnits`). */
export type MfgUnitOption = UnitOption;

/** A measurement unit as a saved line carries it. */
export type MfgMeasurementUnit = {
  id: number;
  symbol: string;
  name?: string;
};

export type MfgStore = {
  id: number;
  name: string;
};

export type MfgLedger = {
  id: number;
  name: string;
};

export type MfgCurrency = {
  id: number;
  code?: string;
  name?: string;
  symbol?: string;
  is_base?: number;
  exchangeRate?: number;
};

export type MfgUser = {
  id?: number;
  name: string;
};

// ---------- Work centers (web ProductionBatches, ProductionReports) ----------

/** A store of a work center, with its sub-stores (web StoreSelector `allowSubStores`). */
export type WorkCenterStore = {
  id: number;
  name: string;
  children?: WorkCenterStore[];
};

/**
 * One of the signed-in user's work centers: a sales outlet of type "work center"
 * (GET /pos/user_outlets/{userId}?type=work center). Web reads `cost_center.id` (the inventory
 * balances and the expenses manifest) and offers `stores` (and their sub-stores) on every line.
 */
export type WorkCenter = {
  id: number;
  name: string;
  address?: string | null;
  status?: string;
  type?: string;
  cost_center: { id: number; name: string };
  stores: WorkCenterStore[];
};

// ---------- Production batches (web batches/) ----------
// A saved line may carry only the objects (`product`, `store`, `measurement_unit`): web reads
// `item.product_id || item.product.id` and the like, so the ids are optional here. The forms set
// them before saving.

/** One row of the batches list (ProductionBatchesListItem). The chip is green when `closed`. */
export type ProductionBatch = {
  id: number;
  batchNo: string;
  start_date: string;
  end_date?: string | null;
  status: string;
  remarks?: string | null;
};

/** One item of a saved inventory consumption (BatchOnScreen, InventoryInputsItemRow). */
export type BatchConsumptionItem = {
  id?: number;
  product: MfgProduct;
  product_id?: number;
  quantity: number;
  /** The cost the consumption was posted at; web falls back to `rate`. */
  unit_cost?: number | null;
  rate?: number | null;
  description?: string | null;
  remarks?: string | null;
  measurement_unit_id?: number;
  measurement_unit?: MfgMeasurementUnit | null;
  unit_symbol?: string | null;
  conversion_factor?: number;
};

/**
 * An inventory consumption already posted for the batch (the "Consumptions" list of the edit
 * form; it can be deleted with inventoryConsumptionsApi.remove(id), procurement services).
 */
export type BatchInventoryConsumption = {
  id: number;
  consumptionNo: string;
  consumption_date: string;
  store: MfgStore;
  items: BatchConsumptionItem[];
};

/**
 * A line of `inventory_inputs`: a new input typed in the form, or (in the manual form) an item of
 * a saved consumption, which web maps to `{ ...item, consumptionNo, consumption_date (ISO),
 * product_id, store_id }` and sends back with the batch. `available_balance`,
 * `current_balance` and `unit_cost` come from productsApi.storeBalances (procurement products
 * services, GET /products/{id}/balances) for the work center's cost center.
 */
export type BatchInventoryInput = {
  id?: number;
  consumptionNo?: string;
  consumption_date: string;
  product_id: number;
  product: MfgProduct;
  store_id: number | null;
  store?: MfgStore | null;
  /** Null when not typed: web lets a line of a product that is not Inventory leave it empty. */
  quantity: number | null;
  /** Required for a product that is not Inventory. */
  rate?: number | null;
  remarks?: string | null;
  description?: string | null;
  measurement_unit_id?: number | null;
  measurement_unit?: MfgMeasurementUnit | null;
  unit_symbol?: string | null;
  conversion_factor?: number;
  /** 'N/A' while the product is not Inventory (web shows it in the read-only balance field). */
  available_balance?: number | string | null;
  current_balance?: number | null;
  unit_cost?: number | null;
};

/**
 * A line of `ledger_expenses` (Other expenses): picked from the expenses manifest
 * (`original_journal_id` set, `isFetched: true`, quantity 1, rate = the journal amount) or typed
 * by hand (an Expenses-group ledger). The amount is quantity × rate; it is not stored.
 */
export type BatchLedgerExpense = {
  id?: number;
  original_journal_id?: number | null;
  ledger_id: number;
  ledger?: MfgLedger | null;
  quantity: number;
  rate: number;
  remarks?: string | null;
  currency_id: number;
  currency?: MfgCurrency | null;
  exchange_rate: number;
  isFetched?: boolean;
};

/** A line of `by_products`: its value is quantity × market_value. */
export type BatchByProduct = {
  id?: number;
  product_id?: number;
  product: MfgProduct;
  store_id?: number;
  store?: MfgStore | null;
  quantity: number;
  /** Null when not typed (web's by-product form leaves it optional). */
  market_value: number | null;
  rate?: number | null;
  remarks?: string | null;
  description?: string | null;
  measurement_unit_id?: number;
  measurement_unit?: MfgMeasurementUnit | null;
  unit_symbol?: string | null;
  conversion_factor?: number;
};

/**
 * A line of `outputs`: closing needs at least one, and their `value_percentage` must total 100.
 * The "Use BOM" form fills the single output from the BOM (value_percentage 100).
 */
export type BatchOutput = {
  id?: number;
  product_id?: number;
  product: MfgProduct;
  store_id?: number;
  store?: MfgStore | null;
  quantity: number;
  value_percentage: number;
  rate?: number | null;
  remarks?: string | null;
  description?: string | null;
  measurement_unit_id?: number;
  measurement_unit?: MfgMeasurementUnit | null;
  unit_symbol?: string | null;
  conversion_factor?: number;
  /** (sic) The BOM's quantity, which the "Use BOM" output carries and sends with the batch. */
  expectedQunatity?: number;
};

/** GET /production-batches/{id}: the batch with its four line lists (the form, the document). */
export type ProductionBatchDetail = ProductionBatch & {
  creator?: MfgUser | null;
  inventory_consumptions?: BatchInventoryConsumption[];
  ledger_expenses?: BatchLedgerExpense[];
  by_products?: BatchByProduct[];
  outputs?: BatchOutput[];
};

/** Suspend keeps the batch open; Close needs an end date and the outputs (web `submit_type`). */
export type ProductionBatchSubmitType = 'suspend' | 'close';

/**
 * The body both batch forms send (POST /production-batches, PUT /production-batches/{id}).
 * Dates are ISO strings (web `dayjs(...).toISOString()`).
 */
export type ProductionBatchPayload = {
  id?: number;
  work_center_id: number;
  start_date: string;
  end_date: string | null;
  remarks?: string | null;
  submit_type: ProductionBatchSubmitType;
  inventory_inputs: BatchInventoryInput[];
  ledger_expenses: BatchLedgerExpense[];
  by_products: BatchByProduct[];
  outputs: BatchOutput[];
};

/** The batches list query (web ProductionBatchesList `queryParams` + JumboRqList page/limit). */
export type ProductionBatchesListParams = MfgListParams & {
  work_center_id: number;
};

/**
 * The Other expenses "Fetch" query (web OtherExpenses): from / to (ISO, within the batch dates),
 * the work center's cost center, and journal types `payment` and `journal_voucher`. Axios sends
 * the lists as `cost_center_ids[]` and `journalable_types[]`, as web does.
 */
export type ExpensesManifestParams = {
  from: string;
  to: string;
  cost_center_ids: number[];
  journalable_types: ('payment' | 'journal_voucher')[];
};

/** One expense of GET /accounts/expenses-manifest (a row the user can pick). */
export type ExpensesManifestRow = {
  id: number;
  journal_date: string;
  description?: string | null;
  amount: number;
  exchange_rate: number;
  currency: MfgCurrency;
  debit_ledger: MfgLedger;
  journalable: {
    voucherNo: string;
    currency?: { code?: string } | null;
  };
};

// ---------- Bills of materials (web boms/) ----------
// As with batch lines, a saved item may carry only `measurement_unit` (web reads
// `item.measurement_unit_id || item.measurement_unit?.id`).

/** One row of GET /bom-options, the "Use BOM" picker (label `bomNo (product_name)`). */
export type BomOption = {
  id: number;
  bomNo: string;
  product_name: string;
};

/** An alternative input product of a BOM item. */
export type BomAlternative = {
  id?: number;
  product_id: number;
  product: MfgProduct;
  quantity: number;
  measurement_unit_id?: number;
  measurement_unit?: MfgMeasurementUnit | null;
  unit_symbol?: string | null;
  conversion_factor?: number;
  /** Web's alternative form carries it over when a saved alternative is edited. */
  remarks?: string | null;
};

/** An input product of a BOM, with its alternatives. */
export type BomItem = {
  id?: number;
  product_id: number;
  product: MfgProduct;
  quantity: number;
  measurement_unit_id?: number;
  measurement_unit?: MfgMeasurementUnit | null;
  unit_symbol?: string | null;
  conversion_factor?: number;
  alternatives?: BomAlternative[];
};

/** One row of the BOMs list (BillOfMaterialsListItem). */
export type BillOfMaterial = {
  id: number;
  bomNo: string;
  product: MfgProduct;
  quantity: number;
  measurement_unit: MfgMeasurementUnit;
};

/**
 * GET /boms/{id}: the BOM with its items (the form, the document and "Use BOM", which scales the
 * items to the produced quantity and offers each item's alternatives).
 */
export type BillOfMaterialDetail = BillOfMaterial & {
  measurement_unit_id?: number;
  conversion_factor?: number;
  description?: string | null;
  creator?: MfgUser | null;
  items: BomItem[];
};

/**
 * An alternative as the BOM form sends it (web sends the whole line, the picked product
 * included). Web's alternative form checks no quantity, so it may be empty (null).
 */
export type BomAlternativePayload = Omit<
  BomAlternative,
  'product_id' | 'quantity' | 'measurement_unit_id'
> & {
  product_id?: number;
  quantity?: number | null;
  measurement_unit_id?: number | null;
};

/**
 * An input product as the BOM form sends it, with its alternatives. The BOM form checks the
 * product id and the quantity of every item before saving.
 */
export type BomItemPayload = Omit<
  BomItem,
  'product_id' | 'quantity' | 'measurement_unit_id' | 'alternatives'
> & {
  product_id?: number;
  quantity?: number;
  measurement_unit_id?: number | null;
  alternatives: BomAlternativePayload[];
};

/**
 * The body of POST /boms and PUT /boms/{id} (web sends the whole form; at least one item). Web
 * checks no output quantity, so it is left out when nothing was typed; `unit_symbol` is set when
 * the output product was registered in the form (web quick add).
 */
export type BillOfMaterialPayload = {
  id?: number;
  product_id: number;
  product?: MfgProduct | null;
  quantity?: number;
  measurement_unit_id: number | null;
  conversion_factor?: number;
  unit_symbol?: string | null;
  items: BomItemPayload[];
};

// ---------- Reports (web reports/productionReportsServices.ts) ----------

/**
 * The output report query. Dates are ISO strings; the ids are sent only when chosen (web leaves
 * them out otherwise).
 */
export type ProductionOutputReportParams = {
  from: string;
  to: string;
  work_center_id?: number;
  cost_center_id?: number;
  product_id?: number;
};

/** The cost report takes the same query without the product. */
export type ProductionCostReportParams = Omit<ProductionOutputReportParams, 'product_id'>;

type ReportProduct = { id: number; name: string };
type ReportUnit = { id: number; symbol: string; name?: string };

/** Web OutputReportResponse. */
export type ProductionOutputReport = {
  summary: {
    total_batches: number;
    total_output_value: number;
    total_by_product_value: number;
    products: {
      product: ReportProduct;
      measurement_unit: ReportUnit;
      total_quantity: number;
      average_unit_cost: number;
      total_value: number;
      batch_count: number;
    }[];
  };
  batches: {
    id: number;
    batchNo: string;
    start_date: string;
    end_date: string;
    work_center: {
      id: number;
      name: string;
      cost_center: { id: number; name: string };
    };
    total_output_value: number;
    total_by_product_value: number;
    outputs: {
      id: number;
      product: ReportProduct;
      measurement_unit: ReportUnit;
      quantity: number;
      unit_cost: number;
      total_value: number;
      value_percentage: number;
    }[];
    by_products: {
      id: number;
      product: ReportProduct;
      measurement_unit: ReportUnit;
      quantity: number;
      market_value_per_unit: number;
      total_market_value: number;
    }[];
  }[];
  period: { from: string; to: string };
};

/** A batch behind a by-product offset (the cost report document lists them when present). */
export type CostReportByProductBatch = {
  batch_id?: number;
  batchNo?: string;
  end_date?: string;
  quantity?: number | string;
  market_value_per_unit?: number | string;
  total_market_value?: number | string;
};

/** Web CostReportResponse (with the by-product batches ProductionCostReportPdf reads). */
export type ProductionCostReport = {
  summary: {
    total_batches: number;
    total_material_cost: number;
    total_ledger_expense_cost: number;
    total_by_product_offset: number;
    net_production_cost: number;
  };
  material_consumptions: {
    product: ReportProduct;
    measurement_unit: ReportUnit;
    total_quantity: number;
    average_unit_cost: number;
    total_cost: number;
    batches: {
      batchNo: string;
      batch_id: number;
      end_date: string;
      quantity: number;
      unit_cost: number;
      total_cost: number;
    }[];
  }[];
  ledger_expenses: {
    ledger: { id: number; name: string };
    currency: { id: number; name: string };
    total_amount: number;
    batches: {
      batchNo: string;
      batch_id: number;
      end_date: string;
      quantity: number;
      rate: number;
      exchange_rate: number;
      total: number;
      remarks: string;
    }[];
  }[];
  by_products: {
    product: ReportProduct;
    measurement_unit: ReportUnit;
    total_quantity: number;
    total_market_value: number;
    batches?: CostReportByProductBatch[];
  }[];
  period: { from: string; to: string };
};
