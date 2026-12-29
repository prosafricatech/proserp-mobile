import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

// Port of live-repo employees/profile/employeeEmployerContributions/
// EmployeeEmployerContributionType.ts.
export type EmployeeEmployerContribution = {
  id: number;
  employee_id: number;
  employer_contribution_type_id: number;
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
  contribution_type?: {
    id: number;
    name: string;
    category?: string;
    computation_method?: string;
  };
};

export type EmployeeEmployerContributionPayload = {
  id?: number;
  employee_id?: number;
  employer_contribution_type_id: number;
  member_no?: string | null;
  value: number;
  effective_from: string;
  effective_to?: string | null;
};

export type EmployeeEmployerContributionListParams = {
  page: number;
  limit: number;
  keyword?: string;
  employee_id?: number;
};

// Web: humanResourcesServices employee employer contribution calls →
// /api/humanResources/employeeEmployerContributions/* BFF routes, which forward to the backend
// /employee-employer-contributions resource.
export const employeeEmployerContributionsApi = {
  async list(params: EmployeeEmployerContributionListParams) {
    const { data } = await api.get<PageResult<EmployeeEmployerContribution>>(
      '/employee-employer-contributions',
      { params }
    );
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<EmployeeEmployerContribution>(
      `/employee-employer-contributions/${id}`
    );
    return data;
  },
  async create(values: EmployeeEmployerContributionPayload) {
    const { data } = await api.post<{ message: string }>(
      '/employee-employer-contributions',
      values
    );
    return data;
  },
  async update(values: EmployeeEmployerContributionPayload & { id: number }) {
    const { data } = await api.put<{ message: string }>(
      `/employee-employer-contributions/${values.id}`,
      values
    );
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message: string }>(
      `/employee-employer-contributions/${id}`
    );
    return data;
  },
};
