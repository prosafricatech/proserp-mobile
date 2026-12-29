import { api } from '../../../client';
import type { Bank, PageResult } from '../types';

export const banksApi = {
  // Web: humanResourcesServices.getBanksList → /api/masters/banks → GET /masters/banks.
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<Bank>>('/masters/banks', { params });
    return data;
  },

  // Web: humanResourcesServices.addBank → /api/masters/banks → POST /masters/banks.
  async create(values: Omit<Bank, 'id'>) {
    const { data } = await api.post('/masters/banks', values);
    return data;
  },

  // Web: humanResourcesServices.updateBank → /api/masters/banks/{id} → PUT /masters/banks/{id}.
  async update(values: Bank) {
    const { data } = await api.put(`/masters/banks/${values.id}`, values);
    return data;
  },

  // Web: humanResourcesServices.deleteBank → /api/masters/banks/{id} → DELETE /masters/banks/{id}.
  async remove(id: string | number) {
    const { data } = await api.delete(`/masters/banks/${id}`);
    return data;
  },
};
