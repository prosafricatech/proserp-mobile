import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type { Designation } from '../designations/services';
import type { EmployeeContract } from './types';

export type EmployeeContractPayload = {
  id?: number;
  employee_id?: number;
  designation_id: number;
  contract_type: string;
  start_date: string;
  end_date?: string | null;
  probation_end_date?: string | null;
  basic_salary: number;
  pay_basis?: string | null;
  standard_hours_per_day?: number | null;
  standard_hours_per_month?: number | null;
  overtime_multiplier?: number | null;
  holiday_work_multiplier?: number | null;
  is_paye_exempt?: boolean | null;
  remarks?: string;
};

const unwrap = <T>(data: T | { data: T }) =>
  (data && typeof data === 'object' && 'data' in (data as object) && !('id' in (data as object))
    ? (data as { data: T }).data
    : data) as T;

// Web: humanResourcesServices *EmployeeContract* → /api/humanResources/employeesContracts/* BFF
// routes, which forward to the backend /employee-contracts resource.
export const employeesContractsApi = {
  async list(params: { page: number; limit: number; keyword?: string; employee_id?: number }) {
    const { data } = await api.get<PageResult<EmployeeContract>>('/employee-contracts', {
      params,
    });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<EmployeeContract | { data: EmployeeContract }>(
      `/employee-contracts/${id}`
    );
    return unwrap(data);
  },
  async create(values: EmployeeContractPayload) {
    const { data } = await api.post<{ message?: string }>('/employee-contracts', values);
    return data;
  },
  async update(values: EmployeeContractPayload & { id: number }) {
    const { data } = await api.put<{ message?: string }>(
      `/employee-contracts/${values.id}`,
      values
    );
    return data;
  },
  // Web terminateEmployeeContract sends only termination_date and remarks.
  async terminate({
    id,
    termination_date,
    remarks,
  }: {
    id: number;
    termination_date: string;
    remarks?: string;
  }) {
    const { data } = await api.post<{ message?: string }>(`/employee-contracts/${id}/terminate`, {
      termination_date,
      remarks,
    });
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/employee-contracts/${id}`);
    return data;
  },
  // Web DesignationsProvider → getAllDesignations → /api/humanResources/designations/
  // all_designations → GET /designations (no params); the provider reads response.data.
  async allDesignations() {
    const { data } = await api.get<Designation[] | { data: Designation[] }>('/designations');
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
};
