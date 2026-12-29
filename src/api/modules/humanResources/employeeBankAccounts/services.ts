import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

// Port of live-repo employees/profile/employeeBankAccounts/EmployeeBankAccountType.ts.
export type EmployeeBankAccount = {
  id: number;
  employee_id: number;
  bank_id: number;
  employee?: {
    first_name?: string;
    middle_name?: string;
    last_name?: string;
  };
  bank?: {
    id: number;
    name: string;
    short_name?: string;
    swift_code?: string;
  };
  bank_name?: string;
  branch?: string;
  bank_code?: string;
  account_number: string;
  account_name: string;
  swift_code?: string;
  is_primary: boolean;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
};

export type EmployeeBankAccountPayload = {
  id?: number;
  employee_id?: number;
  bank_id: number;
  branch?: string;
  bank_code?: string;
  account_number: string;
  account_name: string;
  is_primary: boolean;
};

const unwrap = <T>(data: T | { data: T }) =>
  (data && typeof data === 'object' && 'data' in (data as object) && !('id' in (data as object))
    ? (data as { data: T }).data
    : data) as T;

// Web: humanResourcesServices *EmployeeBankAccount* → /api/humanResources/employeesBankAccounts/*
// BFF routes, which forward to the backend /employee-bank-accounts resource.
export const employeeBankAccountsApi = {
  async list(params: { page: number; limit: number; keyword?: string; employee_id?: number }) {
    const { data } = await api.get<PageResult<EmployeeBankAccount>>('/employee-bank-accounts', {
      params,
    });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<EmployeeBankAccount | { data: EmployeeBankAccount }>(
      `/employee-bank-accounts/${id}`
    );
    return unwrap(data);
  },
  async create(values: EmployeeBankAccountPayload) {
    const { data } = await api.post<{ message?: string }>('/employee-bank-accounts', values);
    return data;
  },
  async update(values: EmployeeBankAccountPayload & { id: number }) {
    const { data } = await api.put<{ message?: string }>(
      `/employee-bank-accounts/${values.id}`,
      values
    );
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/employee-bank-accounts/${id}`);
    return data;
  },
};
