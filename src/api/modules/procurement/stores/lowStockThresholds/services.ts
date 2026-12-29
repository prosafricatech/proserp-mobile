import { api } from '../../../../client';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList';
import type { Paginated } from '../../../../../auth/types';

// Port of live-repo storeStock/lowStockThresholds/lowStockThreshold-services.js, with the
// backend URLs its Next BFF routes call.

export type LowStockThreshold = {
  id: number;
  product_id?: number;
  product: { id?: number; name: string };
  threshold: number;
  cost_centers?: { id: number; name: string }[];
};

export type LowStockThresholdPayload = {
  store_id: number;
  product_ids: number[];
  threshold: number;
  cost_center_ids?: (number | string)[];
};

export type LowStockThresholdListParams = ProsRqPageRequest<Record<string, unknown>> & {
  store_id: number;
};

export const lowStockThresholdsApi = {
  // The BFF forwards page, limit, store_id and keyword.
  // Web: lowStockThresholdServices.getList → /api/lowStockThreshold/{store_id} → GET /low_stock_thresholds/{store_id}.
  async list({ store_id, keyword, page, limit }: LowStockThresholdListParams) {
    const { data } = await api.get<Paginated<LowStockThreshold>>(
      `/low_stock_thresholds/${store_id}`,
      { params: { page, limit, store_id, keyword } }
    );
    return data;
  },

  // Web: lowStockThresholdServices.add → /api/lowStockThreshold/add → POST /low_stock_thresholds.
  async create(payload: LowStockThresholdPayload) {
    const { data } = await api.post<{ message?: string }>('/low_stock_thresholds', payload);
    return data;
  },

  // Web: lowStockThresholdServices.delete → /api/lowStockThreshold/{id}/delete → DELETE /low_stock_thresholds/{id}.
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/low_stock_thresholds/${id}`);
    return data;
  },
};
