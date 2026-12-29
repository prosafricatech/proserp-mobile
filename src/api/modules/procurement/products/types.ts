// Port of live-repo productAndServices/products/ProductType.tsx (only what mobile reads).

export type ProductType = 'Inventory' | 'Non-Inventory' | 'Service' | 'Asset';

export type ProductPhoto = {
  id: number;
  path: string;
  full_path: string;
  is_main: boolean;
  sort_order: number;
};

// One row of GET /products (the Products list).
export type Product = {
  id: number;
  name: string;
  item_name?: string | null;
  type: ProductType | string;
  sku?: string | null;
  brand?: string | null;
  model?: string | null;
  specifications?: string | null;
  description?: string | null;
  vat_exempted?: number | boolean;
  measurement_unit_id: number;
  product_category_id: number;
  measurement_unit?: { id: number; name: string; symbol: string };
  category?: { id: number; name: string };
  main_photo?: ProductPhoto | null;
};

// GET /product_params: suggestions for the free-text product fields.
export type ProductParams = {
  brands?: string[];
  item_names?: string[];
  models?: string[];
  specifications?: string[];
};

// One row of GET /products/{id}/secondary-units. `id` is the measurement unit id.
export type SecondaryUnit = {
  id: number;
  name: string;
  unit_symbol?: string;
  conversion_factor: number | string;
};

// Body of POST /products and PUT /products/{id} (web ProductFormDialogContent values).
export type ProductPayload = {
  id?: number;
  item_name: string;
  product_category_id: number;
  type: string;
  measurement_unit_id: number;
  brand?: string | null;
  model?: string | null;
  sku?: string | null;
  specifications?: string | null;
  description?: string | null;
  vat_exempted: boolean;
  cost_center_id?: number | null;
  store_id?: number | null;
  stock_complement_ledger_id?: number | null;
  opening_balance?: string | null;
  unit_cost?: number | null;
  opening_balance_date?: string | null;
};

export type ProductMutationResponse = {
  message?: string;
  product?: any;
};

// Body of POST /products-registration-excel-template (web ExcelTemplateDownloadTab).
export type ProductTemplateRequest = {
  withProducts: boolean;
  withStock: boolean;
  withAverageCost: boolean;
  as_at: string | null;
  stores?: { name: string | null; cost_centers: string[] }[];
};

// Fields of POST /products/import_registration_excel (web ProductsExcelImport).
export type ProductsImportPayload = {
  products_excel: { uri: string; name: string; type: string };
  stock_as_at: string;
  stock_complement_ledger_id: number;
};

// GET /products/{id}/movements (web ItemMovement report).
export type ProductMovement = {
  movement_date: string;
  description?: string | null;
  reference?: string | null;
  quantity_in: number;
  quantity_out: number;
  average_cost?: number | null;
  selling_price?: number | null;
};

// One row of GET /products/{id}/balances `stock_balances`.
export type ProductStoreBalance = {
  store_id: number;
  cost_center_id?: number | string | null;
  balance: number | string;
  current_balance?: number | string | null;
  unit_cost?: number;
};

// GET /products/{id}/balances (web productServices.getStoreBalances).
export type ProductStoreBalances = {
  stock_balances?: ProductStoreBalance[];
  selling_price?: { price?: number | string | null; bottom_cap?: number | string | null } | null;
};

// The query the store forms send to GET /products/{id}/balances. Web sends the whole object,
// productId included, as the query string.
export type ProductStoreBalancesParams = {
  productId: number;
  as_at?: string;
  storeIds: number[];
  costCenterId?: number | string | null;
  measurement_unit_id?: number | null;
};
