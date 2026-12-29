import type { Paginated } from '../../../../auth/types';
import { api } from '../../../client';
import { appendFile, type PickedFile } from '../../../upload';

// Port of live-repo procurement/stores/[store_id]/stockAdjustments/stock-adjustment-services.js.
// Paths are the backend URLs that the Next route handlers under src/app/api/stockAdjustment/**
// and src/app/api/stores/[id]/getStockAdjustmentList forward to (not the BFF paths).

type Named = { id?: number; name?: string };

export type StockAdjustmentApprovalLevel = {
  id: number;
  position_index?: number;
  label?: string;
  role?: { name?: string } | null;
};

export type StockAdjustmentApproval = {
  id?: number;
  status?: string;
  approval_chain_level_id?: number | string | null;
};

// One row of GET /stores/{id}/stock_adjustments. `status` is in_review / posted / rejected when
// an approval chain applies; `status_label` is the backend's readable form of it.
export type StockAdjustmentRow = {
  id: number;
  adjustmentNo: string;
  adjustment_date: string;
  reference?: string | null;
  reason: string;
  narration?: string | null;
  status?: string | null;
  status_label?: string | null;
  approval_chain?: { levels?: StockAdjustmentApprovalLevel[] } | null;
  approvals?: StockAdjustmentApproval[];
};

// One inventory movement of GET /stock_adjustments/{id}. Editing sends these objects back,
// as web does, so unknown fields are kept.
export type StockAdjustmentMovement = {
  id?: number;
  product_id?: number;
  product: Named & { measurement_unit?: { symbol?: string } };
  cost_center_id?: number;
  cost_center?: { id: number; name: string } | null;
  balance_before?: number;
  actual_stock?: number | string;
  stock_change?: number;
  rate?: number;
  type?: string;
  quantity?: number;
  description?: string | null;
  average_cost?: number | string;
  [key: string]: unknown;
};

export type StockAdjustmentDetails = StockAdjustmentRow & {
  store?: Named | null;
  cost_center?: Named | null;
  creator?: { name?: string } | null;
  stock_complement_ledger?: { id: number; name?: string } | null;
  inventory_movements: StockAdjustmentMovement[];
};

export type StockAdjustmentsListParams = {
  store_id: number;
  keyword: string;
  page: number;
  limit: number;
  from?: string | null;
  to?: string | null;
};

export type StockAdjustmentPayload = {
  id?: number;
  reason: string;
  cost_center_id: number;
  adjustment_date: string;
  store_id: number;
  stock_complement_ledger_id: number;
  narration: string;
  reference: string;
  items: Record<string, unknown>[];
  // Only with "Import Excel" (multipart create).
  stock_excel?: PickedFile | null;
};

export type StockAdjustmentApprovalPayload = {
  adjustment_id: number;
  chain_level_id: number;
  status: 'approved' | 'rejected' | 'on hold';
  remarks: string;
  approval_date?: string;
};

type Message = { message?: string };

// Web add(): multipart. stock_excel goes as the file, items as items[i][key], everything else
// as plain fields (undefined becomes '').
function toAdjustmentFormData({ stock_excel, items, ...fields }: StockAdjustmentPayload) {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (key === 'id' && value == null) return;
    form.append(key, value === undefined ? '' : String(value));
  });
  items.forEach((item, index) => {
    Object.entries(item).forEach(([itemKey, value]) => {
      if (value === undefined || value === null) return;
      form.append(`items[${index}][${itemKey}]`, String(value));
    });
  });
  if (stock_excel) appendFile(form, 'stock_excel', stock_excel);
  return form;
}

export const stockAdjustmentsApi = {
  // Web: getList → /api/stores/{store_id}/getStockAdjustmentList → GET /stores/{store_id}/stock_adjustments.
  async list({ store_id, keyword, page, limit, from, to }: StockAdjustmentsListParams) {
    const { data } = await api.get<Paginated<StockAdjustmentRow>>(
      `/stores/${store_id}/stock_adjustments`,
      { params: { store_id, keyword, page, limit, from, to } }
    );
    return data;
  },
  // Web: show → /api/stockAdjustment/{id}/show → GET /stock_adjustments/{id}.
  async show(id: number) {
    const { data } = await api.get<StockAdjustmentDetails>(`/stock_adjustments/${id}`);
    return data;
  },
  // Multipart, like web.
  // Web: add → /api/stockAdjustment/add → POST /stock_adjustments.
  async create(payload: StockAdjustmentPayload) {
    const { data } = await api.post<Message>('/stock_adjustments', toAdjustmentFormData(payload));
    return data;
  },
  // JSON, like web (an Excel file is only sent on create).
  // Web: update → /api/stockAdjustment/{id}/update → PUT /stock_adjustments/{id}.
  async update({ stock_excel: _file, ...payload }: StockAdjustmentPayload & { id: number }) {
    const { data } = await api.put<Message>(`/stock_adjustments/${payload.id}`, payload);
    return data;
  },
  // Web: delete → /api/stockAdjustment/{id}/delete → DELETE /stock_adjustments/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/stock_adjustments/${id}`);
    return data;
  },
  // Web: addApproval → /api/stockAdjustment/approvals → POST /stock-adjustment-approvals.
  async addApproval(payload: StockAdjustmentApprovalPayload) {
    const { data } = await api.post<Message>('/stock-adjustment-approvals', payload);
    return data;
  },
  // Web: storeServices.getExistedProducts → /api/stores/{storeId}/getExistedProducts → GET /stores/{storeId}/existed_products.
  async existedProducts(storeId: number) {
    const { data } = await api.get<{ product_id: number }[] | { data: { product_id: number }[] }>(
      `/stores/${storeId}/existed_products`
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
};
