import { api } from '../../../client';
import type {
  ProsRqPageRequest,
  ProsRqPageResponse,
} from '../../../../components/list/ProsRqList/types';
import type { ProductOption } from '../../processApproval/requisitions/services';
import { storeIssuesApi, type InventoryConsumption } from '../storeIssues/services';

// Port of live-repo procurement/inventoryConsumptions/inventoryConsumptionsServices.js. The web
// services call Next BFF routes; these call the backend URLs those routes forward to.

type Named = { id: number; name: string };

export type ConsumptionCostCenter = {
  id: number;
  name: string;
  type?: string | null;
  cost_centerable_id?: number | string | null;
};

// One row of GET /inventory-consumptions (InventoryConsumptionListItem).
export type InventoryConsumptionRow = {
  id: number;
  consumptionNo: string;
  consumption_date: string;
  cost_center?: ConsumptionCostCenter | null;
  narration?: string | null;
  // Raised by another process (a requisition issue, a project update): no inline editing.
  is_editable?: boolean;
};

// One consumed line, as the web form keeps it (InventoryConsumptionItemForm values).
export type ConsumptionLine = {
  id?: number;
  product: ProductOption;
  product_id?: number | null;
  quantity: number;
  measurement_unit?: { id?: number; symbol?: string } | null;
  measurement_unit_id?: number | null;
  conversion_factor?: number | null;
  unit_symbol?: string | null;
  description?: string | null;
  ledger?: { id: number; name: string } | null;
  ledger_id?: number | null;
  available_balance?: number | string;
  current_balance?: number;
};

// GET /inventory-consumptions/{id}: the storeIssues document type plus what the edit form reads.
export type InventoryConsumptionDetail = Omit<
  InventoryConsumption,
  'cost_center' | 'items' | 'journals'
> & {
  store_id?: number | null;
  cost_center: ConsumptionCostCenter;
  consumptionable_id?: number | null;
  consumption_type?: string | null;
  reference?: string | null;
  is_editable?: boolean;
  items: (Omit<ConsumptionLine, 'measurement_unit'> & {
    measurement_unit: { id?: number; symbol?: string };
  })[];
  journals: { debit_ledger?: Named; debit_ledger_id?: number | null }[];
};

export type ConsumptionFilters = { from: string | null; to: string | null };

export type ConsumptionPayload = {
  id?: number;
  available_balance: number;
  store_id: number | '' | null;
  narration: string;
  consumption_date: string;
  consumptionable_id?: number | null;
  consumptionable_type: string | null;
  cost_center: ConsumptionCostCenter | null | false;
  // Web's form schema casts it to a string before sending.
  cost_center_id: string | number | null;
  items: (ConsumptionLine & { product_id: number; measurement_unit_id?: number | null })[];
};

// One production batch of a Work Center (consumptionable "Production Batch").
export type ProductionBatchOption = { id: number; batchNo: string };

// Response of GET /products/{id}/balances, fetched with productsApi.storeBalances (products
// services) by the consumption form and Product Insights.
export type ProductStoreBalances = {
  stock_balances?: {
    store_id: number;
    balance: number;
    current_balance?: number | string;
    unit_cost?: number;
  }[];
  selling_price?: { bottom_cap: number } | null;
};

export const inventoryConsumptionsApi = {
  // Web: inventoryConsumptionsServices.getList → /api/inventoryConsumptions → GET /inventory-consumptions.
  // A store tab passes storeId and the BFF calls GET /stores/{storeId}/inventory-consumptions instead;
  // it forwards every query param as is.
  async list({
    storeId,
    ...params
  }: ProsRqPageRequest<ConsumptionFilters> & { storeId?: number | null }) {
    const url = storeId ? `/stores/${storeId}/inventory-consumptions` : '/inventory-consumptions';
    const { data } = await api.get<ProsRqPageResponse<InventoryConsumptionRow>>(url, {
      params: { ...params, storeId: storeId ?? undefined },
    });
    return data;
  },

  // Web: inventoryConsumptionsServices.show → /api/inventoryConsumptions/{id}/show → GET /inventory-consumptions/{id}.
  // The storeIssues service already fetches it.
  async show(id: number) {
    return (await storeIssuesApi.consumption(id)) as unknown as InventoryConsumptionDetail;
  },

  // Web: inventoryConsumptionsServices.add → /api/inventoryConsumptions/add → POST /inventory-consumptions.
  async create(payload: ConsumptionPayload) {
    const { data } = await api.post<{ message?: string }>('/inventory-consumptions', payload);
    return data;
  },

  // Web: inventoryConsumptionsServices.update → /api/inventoryConsumptions/{id}/update → PUT /inventory-consumptions/{id}.
  async update(id: number, payload: ConsumptionPayload) {
    const { data } = await api.put<{ message?: string }>(`/inventory-consumptions/${id}`, payload);
    return data;
  },

  // Web: inventoryConsumptionsServices.delete → /api/inventoryConsumptions/{id}/delete → DELETE /inventory-consumptions/{id}.
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/inventory-consumptions/${id}`);
    return data;
  },

  // Web: productionBatchesServices.getProductionBatches → /api/manufacturing/batches/getProductionBatches → GET /production-batches.
  async productionBatches(filters: {
    cost_center_id: number;
    status: string;
    started_before: string;
  }) {
    // WEB-QUIRK: the form passes a react-query style { queryKey: [...] } object as the params, so
    // the filters reach the backend nested under queryKey[1][queryParams][...]. Mobile sends the
    // same query so the backend returns the same batches.
    const { data } = await api.get<ProductionBatchOption[] | { data: ProductionBatchOption[] }>(
      '/production-batches',
      { params: { queryKey: ['production-batches', { queryParams: filters }] } }
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
};
