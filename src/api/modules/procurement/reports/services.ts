import { api } from '../../../client';

// Port of the services behind live-repo procurement/reports/** (purchase-services.js,
// store-services.js and productCategoryServices.js). Web calls Next BFF routes; these call the
// backend URLs those routes forward to.

type Named = { id: number; name: string };
type CostCenterFilter = { id: number; name: string; code?: string | null; type?: string | null };

// ===== Purchases report (GET /purchase-orders-report) =====

export type PurchasesReportParams = {
  from: string | null;
  to: string | null;
  stakeholder_ids: number[];
  cost_center_ids: number[];
  currency_id: number | '' | null;
};

export type PurchasesReportOrder = {
  id?: number;
  order_date: string;
  orderNo: string;
  stakeholder?: { name?: string } | null;
  cost_centers?: { name?: string }[];
  amount: number;
  received_amount: number;
  exchange_rate: number;
  currency?: { code?: string } | null;
};

export type PurchasesReportData = {
  filters: {
    from: string;
    to: string;
    cost_centers?: CostCenterFilter[] | null;
    suppliers?: { id: number; name: string }[] | null;
    currency?: { id?: number; name?: string; is_base?: number | boolean } | null;
  };
  orders: PurchasesReportOrder[];
};

// ===== Purchases manifest (GET /purchase-manifest-report) =====

export type PurchasesManifestParams = {
  from?: string;
  to?: string;
  stakeholder_ids: number[] | null;
  cost_center_ids: number[];
  status: string;
};

export type PurchaseManifestItem = {
  order_date: string;
  date_required: string | null;
  orderNo: string;
  reference?: string | null;
  product?: {
    id: number;
    type?: string;
    sku?: string | null;
    brand?: string | null;
    model?: string | null;
    specifications?: string | null;
    description?: string | null;
    item_name?: string;
    name: string;
  } | null;
  measurement_unit?: { id: number; name?: string; symbol?: string } | null;
  quantity_ordered: number;
  quantity_received: number;
  // 'billed' for services and non-inventory items, which are fulfilled by billing.
  fulfilment?: 'received' | 'billed' | null;
  billed_amount?: number | null;
  rate: number;
  currency?: { id?: number; name?: string; symbol?: string; code?: string } | null;
  vendor?: { name?: string } | null;
  status: string;
};

export type PurchasesManifestData = {
  filters: {
    cost_centers: CostCenterFilter[] | null;
    from: string;
    to: string;
    suppliers: { id: number; name: string; type?: string | null }[] | null;
    status: string;
  };
  items: PurchaseManifestItem[];
};

// ===== Stock by cost center (POST /stock_by_cost_center) =====

export type StockByCostCenterFilters = {
  cost_center_ids: number[];
  store_id?: number;
  store_ids?: number[];
  product_category_ids?: number[];
  as_at: string;
  show_zero_balance: boolean;
};

export type StockByCostCenterData = {
  filters: { as_at: string; cost_centers?: CostCenterFilter[] | null };
  stores: { id: number; name: string; direct?: boolean }[];
  products: {
    id: number;
    name: string;
    measurement_unit?: { symbol?: string } | null;
    store_balances: Record<string, number>;
    total_balance: number;
    latest_rate?: number;
    total_value?: number;
    value_flag?: boolean;
  }[];
  with_values?: boolean;
  total_value?: number;
};

// ===== Stock transfers (POST /stock_transfers) =====

export type StockTransfersFilters = {
  source_cost_center_ids: number[];
  destination_cost_center_ids: number[];
  columns_by: 'destination' | 'source';
  source_store_ids?: number[];
  destination_store_ids?: number[];
  type?: 'Internal' | 'External';
  include_source_children: boolean;
  include_destination_children: boolean;
  product_category_ids?: number[];
  from: string;
  to: string;
};

export type StockTransfersData = {
  filters: {
    from: string;
    to: string;
    source_stores: string[];
    destination_stores: string[];
    source_cost_centers?: CostCenterFilter[] | null;
    destination_cost_centers?: CostCenterFilter[] | null;
  };
  stores: { id: number; name: string }[];
  products: {
    id: number;
    name: string;
    unit?: string | null;
    store_sent: Record<string, number>;
    store_received: Record<string, number>;
    total_sent: number;
    total_received: number;
    total_pending: number;
    total_value?: number;
    total_received_value?: number;
  }[];
  with_values?: boolean;
  total_value?: number;
  total_received_value?: number;
};

// Web purchaseServices.getPurchasesReport serializer: arrays as key[]=, and no null/'' scalars.
const withoutBlanks = <T extends Record<string, unknown>>(params: T) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== null && value !== undefined && value !== ''
    )
  );

export const procurementReportsApi = {
  // Web: purchaseServices.getPurchasesReport → /api/purchaseOrders/getPurchasesReport → GET /purchase-orders-report.
  async purchasesReport(params: PurchasesReportParams) {
    const { data } = await api.get<PurchasesReportData>('/purchase-orders-report', {
      params: withoutBlanks(params),
    });
    return data;
  },

  // Web: purchaseServices.getPurchasesManifestData → /api/purchaseOrders/purchaseManifestReport → GET /purchase-manifest-report.
  // The BFF forwards the query as is.
  async purchasesManifest(params: PurchasesManifestParams) {
    const { data } = await api.get<PurchasesManifestData>('/purchase-manifest-report', {
      params,
    });
    return data;
  },

  // Web: storeServices.getStockByCostCenter → /api/stores/stockByCostCenter → POST /stock_by_cost_center.
  async stockByCostCenter(filters: StockByCostCenterFilters) {
    const { data } = await api.post<StockByCostCenterData>('/stock_by_cost_center', filters);
    return data;
  },

  // Web: storeServices.getStockByCostCenterExcel → /api/stores/stockByCostCenterExcel → POST /stock_by_cost_center.
  // The same request with export=excel; the backend builds the file.
  async stockByCostCenterExcel(filters: StockByCostCenterFilters) {
    const { data } = await api.post<ArrayBuffer>(
      '/stock_by_cost_center',
      { ...filters, export: 'excel' },
      { responseType: 'arraybuffer' }
    );
    return data;
  },

  // Web: storeServices.getStockTransfers → /api/stores/stockTransfers → POST /stock_transfers.
  async stockTransfers(filters: StockTransfersFilters) {
    const { data } = await api.post<StockTransfersData>('/stock_transfers', filters);
    return data;
  },

  // Web: storeServices.getStockTransfersExcel → /api/stores/stockTransfersExcel → POST /stock_transfers.
  // The same request with export=excel; the backend builds the file.
  async stockTransfersExcel(filters: StockTransfersFilters) {
    const { data } = await api.post<ArrayBuffer>(
      '/stock_transfers',
      { ...filters, export: 'excel' },
      { responseType: 'arraybuffer' }
    );
    return data;
  },

  // Web: productCategoryServices.getCategoryOptions → /api/masters/products/product_categories/getCategoryOptions → GET /product_category_options.
  async productCategoryOptions() {
    const { data } = await api.get<Named[] | { data: Named[] }>('/product_category_options');
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
};
