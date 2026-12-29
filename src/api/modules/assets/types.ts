// Port of the asset shapes more than one asset screen reads (live-repo src/components/assets/ and
// src/components/assetBookings/). Web declares no types for them (its components read `any`);
// the shapes below follow what web reads and sends: AssetRegisterListItem, AssetFormDialogContent,
// AssetRegisterItemAction, AssetDisposalDialogContent, DepreciationRunViewDialogContent /
// DepreciationRunPDF (each entry's asset), AssetGlMappingFormDialogContent (the depreciation
// methods) and the bookings' AssetDetailSelector, calendar, form and detail. Field names are the
// backend's.
//
// Owner: scaffold (S0); ask the coordinator to change this file. Each slice keeps its own request
// and response types (payloads, previews, report rows, bookings) next to its services.
//
// Amounts are `number | string`: Laravel decimals may arrive as strings. Convert with Number()
// before arithmetic (web relies on JavaScript's implicit conversion, e.g. the NBV subtraction).

// ---------- Shared ----------

/** What every asset list answers (Laravel paginator; web JumboRqList reads `data` and `total`). */
export type AssetPage<T> = {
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
export type AssetListParams = {
  page?: number;
  limit?: number;
  keyword?: string;
};

/** What a save or delete answers (web shows `message` in its snackbar). */
export type AssetMessage = { message: string };

/** An amount as the backend sends it (see the note at the top). */
export type AssetAmount = number | string;

/** A record the asset points at by id and name (store, cost center). */
export type AssetNamedRef = {
  id: number;
  name: string;
};

// ---------- Categories and depreciation methods ----------

/**
 * A product category: a row of GET /product_category_options (the register's category filter, the
 * GL mapping form) and an asset product's `category`. A GL mapping exists per category.
 */
export type AssetCategory = {
  id: number;
  name: string;
};

/**
 * The depreciation methods in web's order (METHODS in AssetFormDialogContent and
 * AssetGlMappingFormDialogContent). Labels: dictionary.assets.common.depreciationMethods.
 */
export const DEPRECIATION_METHODS = [
  'straight_line',
  'reducing_balance',
  'fixed_percentage',
  'none',
] as const;

export type DepreciationMethod = (typeof DEPRECIATION_METHODS)[number];

// ---------- Assets ----------

/**
 * An asset's status. Labels: dictionary.assets.register.list.status. Web's status filter lists
 * them as active, under_maintenance, draft, disposed (after "all").
 */
export type AssetStatus = 'draft' | 'active' | 'under_maintenance' | 'disposed';

/**
 * The product an asset item belongs to (type 'Asset'). The register and the depreciation runs read
 * `name`; the bookings read `item_name`.
 */
export type AssetProduct = {
  id: number;
  name?: string | null;
  item_name?: string | null;
  type?: string | null;
  category?: AssetCategory | null;
};

/** The physical item behind an asset: its identification (serial number) and remarks. */
export type AssetProductItem = {
  id?: number;
  identification?: string | null;
  remarks?: string | null;
  product?: AssetProduct | null;
};

/**
 * One depreciation charge of an asset (`latest_depreciation_entry`, `depreciation_entries`).
 * Web's net book value: acquisition_cost − (latest entry's accumulated_depreciation_after ??
 * accumulated_depreciation_bf ?? 0).
 */
export type AssetDepreciationEntry = {
  id?: number;
  depreciation_amount?: AssetAmount | null;
  accumulated_depreciation_after?: AssetAmount | null;
  net_book_value_after?: AssetAmount | null;
};

/** A disposed asset's disposal (web undoes it with DELETE /assets/disposals/{id}). */
export type AssetDisposal = {
  id: number;
};

/** The employee holding an asset (only with the Human Resources subscription). */
export type AssetCustodian = {
  id: number;
  name?: string | null;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
};

/** The product billed when a booking of the asset is billed (Service or Non-Inventory). */
export type AssetBillingProduct = {
  id?: number;
  name?: string | null;
  item_name?: string | null;
};

/**
 * An asset (backend `asset_detail`): a row of GET /assets (the register, its row actions, the asset
 * form in edit and activate modes, the disposal dialog) and the asset a depreciation entry points
 * at (the run view and its PDF read code, product name, category and cost center).
 */
export type AssetDetail = {
  id: number;
  code: string;
  status: AssetStatus;
  product_item?: AssetProductItem | null;
  acquisition_date?: string | null;
  acquisition_cost?: AssetAmount | null;
  salvage_value?: AssetAmount | null;
  accumulated_depreciation_bf?: AssetAmount | null;
  depreciation_method?: DepreciationMethod | null;
  useful_life_months?: number | null;
  depreciation_rate?: AssetAmount | null;
  depreciation_start_date?: string | null;
  current_store_id?: number | null;
  current_store?: AssetNamedRef | null;
  current_custodian_id?: number | null;
  current_custodian?: AssetCustodian | null;
  cost_center_id?: number | null;
  cost_center?: AssetNamedRef | null;
  is_bookable?: boolean | null;
  billing_product_id?: number | null;
  billing_product?: AssetBillingProduct | null;
  attachments_count?: number | null;
  latest_depreciation_entry?: AssetDepreciationEntry | null;
  depreciation_entries?: AssetDepreciationEntry[] | null;
  disposal?: AssetDisposal | null;
};

// ---------- What the bookings need from an asset ----------

/**
 * A bookable asset: a row of GET /asset-bookings/asset-options (web AssetDetailSelector and the
 * calendar's asset filter) and a booking's `asset_detail`. Web labels it
 * `code — (identification || product.item_name)`; the linkable sales are filtered by its
 * `cost_center_id` and `billing_product_id`. The POS quick add keeps its own copy (BookableAsset in
 * src/api/modules/pos/assetBookings/services.ts).
 */
export type BookableAssetDetail = {
  id: number;
  code: string;
  cost_center_id?: number | null;
  billing_product_id?: number | null;
  billing_product?: AssetBillingProduct | null;
  product_item?: AssetProductItem | null;
};
