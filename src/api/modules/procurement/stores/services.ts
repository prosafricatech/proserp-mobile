import { api } from '../../../client';
import type { ProsRqPageRequest } from '../../../../components/list/ProsRqList';
import type { Paginated } from '../../../../auth/types';
import type { Store, StoreFormData, StoreMutationResponse } from './types';

// Port of live-repo procurement/stores/store-services.js (backend URLs, not the BFF paths).
// `show` stays stable because StoreProfileProvider uses it.
export const storesApi = {
  // The BFF forwards only keyword, page and limit (web also sends `type`, which it drops).
  // Web: storeServices.getList → /api/stores → GET /stores.
  async list({ keyword, page, limit }: ProsRqPageRequest<Record<string, unknown>>) {
    const { data } = await api.get<Paginated<Store>>('/stores', {
      params: { keyword, page, limit },
    });
    return data;
  },

  // Web: storeServices.show → /api/stores/{id}/show → GET /stores/{id}.
  async show(id: number) {
    const { data } = await api.get<Store>(`/stores/${id}`);
    return data;
  },

  // Web: storeServices.add → /api/stores/add → POST /stores.
  async create(values: StoreFormData) {
    const { data } = await api.post<StoreMutationResponse>('/stores', values);
    return data;
  },

  // Web: storeServices.update → /api/stores/{id}/update → PUT /stores/{id}.
  async update(values: StoreFormData & { id: number }) {
    const { data } = await api.put<StoreMutationResponse>(`/stores/${values.id}`, values);
    return data;
  },

  // Web: storeServices.delete → /api/stores/{id}/delete → DELETE /stores/{id}.
  async remove(id: number) {
    const { data } = await api.delete<StoreMutationResponse>(`/stores/${id}`);
    return data;
  },
};
