import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

// Port of live-repo employees/profile/employeeDeductions/EmployeeDeductionType.ts.
export type EmployeeDeduction = {
  id: number;
  employee_id: number;
  deduction_type_id: number;
  member_no?: string | null;
  value: number;
  effective_from: string;
  effective_to?: string | null;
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
  deduction_type?: {
    id: number;
    name: string;
    category?: string;
    computation_method?: string;
    is_pre_tax?: boolean;
  };
};

export type EmployeeDeductionPayload = {
  id?: number;
  employee_id?: number;
  deduction_type_id: number;
  member_no?: string | null;
  value: number;
  effective_from: string;
  effective_to?: string | null;
};

export type EmployeeDeductionListParams = {
  page: number;
  limit: number;
  keyword?: string;
  employee_id?: number;
};

// Web: humanResourcesServices employee deduction calls → /api/humanResources/employeeDeductions/*
// BFF routes, which forward to the backend /employee-deductions resource.
export const employeeDeductionsApi = {
  async list(params: EmployeeDeductionListParams) {
    const { data } = await api.get<PageResult<EmployeeDeduction>>('/employee-deductions', {
      params,
    });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<EmployeeDeduction>(`/employee-deductions/${id}`);
    return data;
  },
  async create(values: EmployeeDeductionPayload) {
    const { data } = await api.post<{ message: string }>('/employee-deductions', values);
    return data;
  },
  async update(values: EmployeeDeductionPayload & { id: number }) {
    const { data } = await api.put<{ message: string }>(
      `/employee-deductions/${values.id}`,
      values
    );
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message: string }>(`/employee-deductions/${id}`);
    return data;
  },
};
