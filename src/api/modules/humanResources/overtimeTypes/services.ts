import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

export type OvertimeType = {
  id: number;
  name: string;
  code?: string | null;
  multiplier: number;
  is_taxable: boolean;
  description?: string | null;
};

export type OvertimeTypePayload = Omit<OvertimeType, 'id'> & { id?: number };

// Web: humanResourcesServices overtime type calls → /api/humanResources/overtimeTypes/*
// BFF routes, which forward to the backend /overtime-types resource.
export const overtimeTypesApi = {
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<OvertimeType>>('/overtime-types', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<OvertimeType>(`/overtime-types/${id}`);
    return data;
  },
  async create(values: OvertimeTypePayload) {
    const { data } = await api.post('/overtime-types', values);
    return data;
  },
  async update(values: OvertimeTypePayload & { id: number }) {
    const { data } = await api.put(`/overtime-types/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete(`/overtime-types/${id}`);
    return data;
  },
};
