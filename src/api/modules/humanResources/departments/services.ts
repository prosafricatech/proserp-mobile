import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

export type Department = {
  id: number;
  name: string;
  code?: string | null;
  description?: string | null;
  salary_expense_ledger_id?: number | null;
};

export type DepartmentPayload = Omit<Department, 'id'> & { id?: number };

// Web: humanResourcesServices department calls → /api/humanResources/departments/* BFF
// routes, which forward to the backend /departments resource.
export const departmentsApi = {
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<Department>>('/departments', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<Department>(`/departments/${id}`);
    return data;
  },
  async create(values: DepartmentPayload) {
    const { data } = await api.post('/departments', values);
    return data;
  },
  async update(values: DepartmentPayload & { id: number }) {
    const { data } = await api.put(`/departments/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete(`/departments/${id}`);
    return data;
  },
};
