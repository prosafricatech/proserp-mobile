// Request and response shapes of the POS reports (live-repo src/components/pos/reports/** and
// pos/counter/ProductSalesReportDialog.tsx), as the backend returns them.

type Id = number | string;

// ===== Sales Manifest (GET /pos/sales-manifest) =====

// Web SalesManifest form values (sent as the query).
export type SalesManifestParams = {
  from: string;
  to: string;
  with_collection_distribution: boolean;
  sales_outlet_id?: Id | null;
  counter_ids?: Id[] | null;
  stakeholder_ids?: Id[];
  user_ids?: Id[];
  user_names?: string[];
  sales_people?: string[];
};

// Web downloadExcelTemplate filters (the JSON body of POST /pos/sales-manifest-excel).
export type SalesManifestExcelFilters = {
  from: string;
  to: string;
  sales_outlet_id?: Id | null;
  counter_ids?: Id[] | null;
  stakeholder_ids?: Id[];
  user_ids?: Id[];
  sales_people?: string[];
  with_collection_distribution: boolean;
  separate_vat: boolean;
};

export type SalesManifestItem = {
  id: number;
  cost: number;
  quantity: number;
  rate: number;
  measurement_unit: { symbol: string };
  product: { id?: number; name: string; vat_exempted?: boolean | number | null };
};

export type SalesManifestTransaction = {
  id: number;
  transaction_no: string;
  transaction_date: string;
  counter: string;
  currency: { id?: number; code: string; symbol: string; is_base?: boolean | number };
  exchange_rate: number;
  items: SalesManifestItem[];
  reference: string | null;
  stakeholder: { id?: number; name: string };
  vat_percentage: number;
};

export type CollectionDistribution = { id?: number; name: string; amount: number };

export type SalesManifestData = {
  filters: {
    from: string;
    to: string;
    counters?: { id: number; name: string }[];
    sales_outlets: { id: number; name: string }[];
    sales_people: string[];
    stakeholders: { id: number; name: string }[];
  };
  transactions: SalesManifestTransaction[];
  collection_distribution?: CollectionDistribution[];
};

// ===== Sales Performance (GET /pos/sales-performance) =====

export type SalesPerformanceGroupBy = 'customer' | 'sales_person';
export type SalesPerformanceOrderBy = 'amount_ordered' | 'amount_collected';

export type SalesPerformanceParams = {
  from: string;
  to: string;
  group_by: SalesPerformanceGroupBy;
  include_fuel_vouchers?: 0 | 1;
  order_by: SalesPerformanceOrderBy;
  limit?: number;
  sales_outlet_id?: Id;
  stakeholder_ids?: Id[];
  sales_people?: string[];
};

export type SalesPerformanceProductRow = {
  product_id: number;
  product_name: string;
  unit_symbol?: string | null;
  quantity: number;
  amount_ordered: number;
  amount_dispatched: number;
};

export type SalesPerformanceRow = {
  key: number | string;
  label: string;
  stakeholder_id?: number | null;
  transaction_count: number;
  amount_ordered: number;
  amount_collected: number;
  // Of the figures above, what came from fuel vouchers (when they are included).
  fuel_voucher_count?: number;
  fuel_voucher_amount?: number;
  products: SalesPerformanceProductRow[];
};

export type SalesPerformanceData = {
  data?: SalesPerformanceRow[];
  includes_fuel_vouchers?: boolean;
};

// ===== Product Sales Report (GET /pos/product-sales-report) =====

export type ProductSalesReportGroupBy =
  'price' | 'counter' | 'client' | 'sales_person' | 'category' | 'brand';

export type ProductSalesReportParams = {
  group_by?: ProductSalesReportGroupBy[];
  from: string;
  to: string;
  counter_ids?: Id[];
  stakeholder_ids?: Id[];
  product_ids?: Id[];
};

export type ProductSalesReportRow = {
  groups?: Record<string, string | number> | null;
  product_id: number;
  product_name: string;
  unit_symbol?: string | null;
  quantity_ordered: number;
  quantity_dispatched: number;
  amount_ordered: number;
  amount_dispatched: number;
  payment_received: number;
};

export type ProductSalesReportTotals = {
  quantity_ordered: number;
  quantity_dispatched: number;
  amount_ordered: number;
  amount_dispatched: number;
  payment_received: number;
};

export type ProductSalesReportData = {
  data?: ProductSalesReportRow[];
  totals?: ProductSalesReportTotals;
  collection_distribution?: { id: number; name: string; amount: number }[];
};

// ===== Debtors Daily Balances (GET /pos/debtors-daily-balances) =====

export type DebtorsDailyBalancesParams = {
  as_at: string;
  days: number;
  sales_only: 0 | 1;
  cost_center_ids: 'all' | Id[];
};

export type DebtorsDailyBalancesReport = {
  days: { date: string }[];
  rows: { stakeholder_id: number | null; name: string; balances: number[] }[];
  totals: number[];
  totals_owed?: number[];
  totals_credit?: number[];
  filters: { as_at: string; sales_only?: boolean };
};

// ===== Top products (GET /product-sales) =====

export type TopProductsTop = 'products' | 'product categories' | 'brands';

export type TopProductsParams = {
  from?: string;
  to?: string;
  top: TopProductsTop;
  order_by: string;
  order_direction: string;
  limit: string;
  cost_center_ids: 'all' | Id[];
  sales_persons: string[];
};

export type TopProductRow = {
  name: string;
  unit_symbol: string;
  quantity: number;
  revenue: number;
  cogs: number;
  profit: number;
  margin?: number | string | null;
};
