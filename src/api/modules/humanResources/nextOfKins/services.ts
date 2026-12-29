import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

// Port of live-repo employees/profile/nextOfKins/NextOfKinType.ts.
export type NextOfKin = {
  id: number;
  employee_id: number;
  name: string;
  relationship: string;
  phone?: string;
  email?: string;
  address?: string;
  is_primary: boolean;
  created_by: number;
  created_at?: string;
  updated_at?: string;
  employee?: {
    id: number;
    first_name: string;
    middle_name?: string;
    last_name: string;
    employee_number?: string;
  };
};

export type NextOfKinPayload = {
  id?: number;
  employee_id?: number;
  name: string;
  relationship: string;
  phone?: string;
  email?: string;
  address?: string;
  is_primary: boolean;
};

const unwrap = <T>(data: T | { data: T }) =>
  (data && typeof data === 'object' && 'data' in (data as object) && !('id' in (data as object))
    ? (data as { data: T }).data
    : data) as T;

// Web: humanResourcesServices *EmployeeNextOfKin* → /api/humanResources/employeesNextOfKins/*
// BFF routes, which forward to the backend /employee-next-of-kins resource.
export const nextOfKinsApi = {
  async list(params: { page: number; limit: number; keyword?: string; employee_id?: number }) {
    const { data } = await api.get<PageResult<NextOfKin>>('/employee-next-of-kins', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<NextOfKin | { data: NextOfKin }>(`/employee-next-of-kins/${id}`);
    return unwrap(data);
  },
  async create(values: NextOfKinPayload) {
    const { data } = await api.post<{ message?: string }>('/employee-next-of-kins', values);
    return data;
  },
  async update(values: NextOfKinPayload & { id: number }) {
    const { data } = await api.put<{ message?: string }>(
      `/employee-next-of-kins/${values.id}`,
      values
    );
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/employee-next-of-kins/${id}`);
    return data;
  },
};
