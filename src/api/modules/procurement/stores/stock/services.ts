import { api } from '../../../../client';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList';
import type { Paginated } from '../../../../../auth/types';
import type { ProductMovement } from '../../products/types';

// Store stock and stock report services. Ports of live-repo store-services.js (getStockList,
// getStock, getStockMovement*) and assetsServices.convertFromStock, with the backend URLs the
// Next BFF routes call. Item movement data comes from productsApi.movements (web
// productServices.getProductMovements) and category options from productCategoriesApi.options;
// the report types live here.

type NamedRef = { id: number; name: string };

// ---- Stock list (web StoreStock / StockListItem) ----

export type StockListItem = {
  // The product id: web passes it as product_id to the movement and convert dialogs.
  id: number;
  name: string;
  category_name?: string | null;
  balance: number;
  measurement_unit: { symbol: string };
  type?: string | null;
  latest_rate?: number | null;
};

export type StockListParams = ProsRqPageRequest<{ include_children: boolean }> & { id: number };

// ---- Stock report (web StockReport) ----

export type StockSortField = 'item_name' | 'brand' | 'model' | 'specifications' | 'sku';

export type StockReportParams = {
  as_at: string;
  store_id: number | null;
  cost_center_ids: (number | string)[];
  product_category_ids?: number[];
  show_zero_balance: 0 | 1;
  sort_by: StockSortField;
  sort_direction: 'asc' | 'desc';
  include_children: boolean;
};

export type StockReportItem = {
  id?: number;
  name: string;
  type?: string | null;
  balance: number;
  latest_rate: number;
  measurement_unit: { symbol: string };
  item_name?: string | null;
  brand?: string | null;
  model?: string | null;
  specifications?: string | null;
  sku?: string | null;
  category?: { name?: string } | null;
  description?: string | null;
};

// ---- Stock movement / dormant stock (web StockMovement) ----

export type StockMovementParams = {
  from: string | null;
  to: string | null;
  store_id: number | null;
  cost_center_ids: (number | string)[];
  product_category_ids?: number[];
  include_children: boolean;
  // Sent by the web Filter submit (the form values), not by the switch refetches.
  isFromDashboard?: boolean;
  // Sent by the switch refetches (web buildFilters), not by the Filter submit.
  with_details?: boolean;
};

type Quantity = number | string | null;

export type StockMovementRow = {
  name: string;
  unit_symbol?: string;
  opening_balance: Quantity;
  quantity_received: Quantity;
  quantity_produced: Quantity;
  quantity_sold: Quantity;
  quantity_consumed: Quantity;
  quantity_transferred_out: Quantity;
  quantity_transferred_in: Quantity;
  stock_gain: Quantity;
  stock_loss: Quantity;
  latest_rate: number;
  amount_received?: Quantity;
  amount_produced?: Quantity;
  amount_transferred_in?: Quantity;
  amount_gain?: Quantity;
};

export type StockMovementResponse = {
  movements: StockMovementRow[];
  filters: { from: string; to: string; cost_centers?: NamedRef[] };
};

// ---- Item movement (web ItemMovement, fetched with productsApi.movements) ----

export type { ProductMovement };

export type ProductMovementsParams = {
  isFromDashboard: boolean;
  from: string | null;
  to: string | null;
  product_id: number;
  store_id: number | null;
  cost_center_ids: (number | string)[];
};

export type ProductMovementsResponse = {
  movements: ProductMovement[];
  filters: {
    from: string;
    to: string;
    cost_centers?: NamedRef[];
    product: { id?: number; name: string };
  };
};

// ---- Convert to asset (web ConvertToAssetDialogContent) ----

export type ConvertToAssetPayload = {
  quantity: number;
  asset_product_id: number;
  cost_center_id: number | null;
  conversion_date: string;
  remarks?: string | null;
  identifications: string[];
  product_id: number;
  store_id?: number;
};

export const storeStockApi = {
  // Web: storeServices.getStockList → /api/stores/{id}/getStockList → GET /stores/{id}/stock_list.
  async list({ id, keyword, page, limit, include_children }: StockListParams) {
    const { data } = await api.get<Paginated<StockListItem>>(`/stores/${id}/stock_list`, {
      params: { keyword, page, limit, include_children },
    });
    return data;
  },

  // Every filter, no page: the backend returns the whole list.
  // Web: storeServices.getStock → /api/stores/{store_id}/getStock → GET /stores/{store_id}/stock_list.
  async report(params: StockReportParams) {
    const { data } = await api.get<StockReportItem[] | { data: StockReportItem[] }>(
      `/stores/${params.store_id}/stock_list`,
      { params }
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },

  // The BFF picks the backend path from `dormant` and forwards every parameter (dormant too).
  // Web: storeServices.getStockMovement → /api/stores/{store_id}/getStockMovement → GET /stores/{store_id}/stock_movement (dormant: GET /stores/{store_id}/dormant_stock).
  async movement(params: StockMovementParams, dormant: boolean) {
    const type = dormant ? 'dormant_stock' : 'stock_movement';
    const { data } = await api.get<StockMovementResponse>(`/stores/${params.store_id}/${type}`, {
      params: { ...params, dormant },
    });
    return data;
  },

  // Every store (dashboard and procurement reports with no store picked).
  // Web: storeServices.getStockMovementAllStores → /api/stores/getStockMovementAllStores → GET /stock_movement.
  async movementAllStores(params: StockMovementParams, dormant: boolean) {
    const { data } = await api.get<StockMovementResponse>('/stock_movement', {
      params: { ...params, dormant },
    });
    return data;
  },

  // Web: assetsServices.convertFromStock → /api/assets/convert-from-stock → POST /assets/convert-from-stock.
  async convertToAsset(payload: ConvertToAssetPayload) {
    const { data } = await api.post<{ message?: string }>('/assets/convert-from-stock', payload);
    return data;
  },
};
