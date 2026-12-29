import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

export type LeaveType = {
  id: number;
  name: string;
  days_per_year: number;
  cycle_months?: number;
  carry_forward_months?: number | null;
  excludes_saturday?: boolean;
  excludes_sunday?: boolean;
};

export type LeaveTypeApplyScope = 'none' | 'all' | 'active_contracts';

export type LeaveTypePayload = Omit<LeaveType, 'id'> & {
  id?: number;
  apply_to_employees?: LeaveTypeApplyScope;
  apply_to_gender?: 'male' | 'female';
  apply_start_date?: string;
  force_update?: boolean;
};

// A save that would touch existing allocations is refused with these counts until it is
// resent with force_update: true.
export type LeaveTypeBulkCounts = {
  would_update?: number;
  would_create?: number;
  would_skip?: number;
};

// Web: humanResourcesServices leave type calls → /api/humanResources/leave_types/* BFF
// routes, which forward to the backend /leave-types resource.
export const leaveTypesApi = {
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<LeaveType>>('/leave-types', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<LeaveType>(`/leave-types/${id}`);
    return data;
  },
  async create(values: LeaveTypePayload) {
    const { data } = await api.post('/leave-types', values);
    return data;
  },
  async update(values: LeaveTypePayload & { id: number }) {
    const { data } = await api.put(`/leave-types/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete(`/leave-types/${id}`);
    return data;
  },
};
