import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

// Port of live-repo employees/profile/leaveAllocations/LeaveAllocationType.ts.
export type LeaveAllocation = {
  id: number;
  employee_id: number;
  leave_type_id: number;
  start_date: string;
  end_date?: string;
  allocated_days: number;
  used_days?: number;
  remaining_days?: number;
  carried_forward_days?: number;
  carried_forward_from_id?: number | null;
  carry_forward_expires_at?: string | null;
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
  leave_type?: {
    id: number;
    name: string;
    days_per_year?: number;
    cycle_months?: number;
    carry_forward_months?: number | null;
  };
};

export type LeaveAllocationPayload = {
  id?: number;
  employee_id?: number;
  leave_type_id: number;
  start_date: string;
  allocated_days: number;
};

const unwrap = <T>(data: T | { data: T }) =>
  (data && typeof data === 'object' && 'data' in (data as object) && !('id' in (data as object))
    ? (data as { data: T }).data
    : data) as T;

// Web: humanResourcesServices *LeaveAllocation* → /api/humanResources/leaveAllocations/* BFF
// routes, which forward to the backend /leave-allocations resource.
export const leaveAllocationsApi = {
  async list(params: { page: number; limit: number; keyword?: string; employee_id?: number }) {
    const { data } = await api.get<PageResult<LeaveAllocation>>('/leave-allocations', {
      params,
    });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<LeaveAllocation | { data: LeaveAllocation }>(
      `/leave-allocations/${id}`
    );
    return unwrap(data);
  },
  async create(values: LeaveAllocationPayload) {
    const { data } = await api.post<{ message?: string }>('/leave-allocations', values);
    return data;
  },
  async update(values: LeaveAllocationPayload & { id: number }) {
    const { data } = await api.put<{ message?: string }>(`/leave-allocations/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/leave-allocations/${id}`);
    return data;
  },
  async bulkRemove(ids: number[]) {
    const { data } = await api.delete<{ message?: string }>('/leave-allocations/bulk', {
      data: { ids },
    });
    return data;
  },
  async bulkUpdateStartDate(values: { ids: number[]; start_date: string }) {
    const { data } = await api.put<{ message?: string }>(
      '/leave-allocations/bulk/start-date',
      values
    );
    return data;
  },
};
