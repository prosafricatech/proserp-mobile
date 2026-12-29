import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

export type Designation = {
  id: number;
  title: string;
  code?: string | null;
  description?: string | null;
};

export type DesignationPayload = Omit<Designation, 'id'> & { id?: number };

// Web: humanResourcesServices designation calls → /api/humanResources/designations/* BFF
// routes, which forward to the backend /designations resource.
export const designationsApi = {
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<Designation>>('/designations', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<Designation>(`/designations/${id}`);
    return data;
  },
  async create(values: DesignationPayload) {
    const { data } = await api.post('/designations', values);
    return data;
  },
  async update(values: DesignationPayload & { id: number }) {
    const { data } = await api.put(`/designations/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete(`/designations/${id}`);
    return data;
  },
};
