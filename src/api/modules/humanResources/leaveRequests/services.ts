import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type { LeaveRequest } from '../myHr/leave/services';

export type { LeaveRequest, LeaveRequestApproval } from '../myHr/leave/services';

export type HrLeaveRequestPayload = {
  employee_id: number;
  leave_type_id: number;
  start_date: string;
  end_date: string;
  days_requested: number;
  reason?: string;
};

export type LeaveApprovalStatus = 'approved' | 'rejected' | 'on hold';

export type LeaveApprovalPayload = {
  status: LeaveApprovalStatus;
  days_approved?: number;
  approved_start_date?: string;
  approved_end_date?: string;
  remarks: string;
  approval_date?: string;
};

export type LeaveDirectDecisionPayload = {
  id: number;
  days_approved?: number;
  remarks?: string;
  reviewed_at?: string;
};

// Web: humanResourcesServices leave request calls → /api/humanResources/leaveRequests/* and
// leaveRequestApprovals/* BFF routes, which forward to /leave-requests and
// /leave-request-approvals.
export const leaveRequestsApi = {
  async list(params: {
    page: number;
    limit: number;
    keyword?: string;
    employee_id?: number;
    next_approval_role_id?: number | null;
  }) {
    const { data } = await api.get<PageResult<LeaveRequest>>('/leave-requests', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<LeaveRequest | { data: LeaveRequest }>(`/leave-requests/${id}`);
    return (
      'data' in (data as object) ? (data as { data: LeaveRequest }).data : data
    ) as LeaveRequest;
  },
  async create(values: HrLeaveRequestPayload) {
    const { data } = await api.post('/leave-requests', values);
    return data;
  },
  async update(values: HrLeaveRequestPayload & { id: number }) {
    const { data } = await api.put(`/leave-requests/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete(`/leave-requests/${id}`);
    return data;
  },
  async cancel(id: number) {
    const { data } = await api.post(`/leave-requests/${id}/cancel`);
    return data;
  },
  // Direct decision for requests without an approval chain.
  async approve({ id, ...payload }: LeaveDirectDecisionPayload) {
    const { data } = await api.post(`/leave-requests/${id}/approve`, payload);
    return data;
  },
  async reject({ id, ...payload }: LeaveDirectDecisionPayload) {
    const { data } = await api.post(`/leave-requests/${id}/reject`, payload);
    return data;
  },
  // Chain approvals.
  async addApproval(
    payload: LeaveApprovalPayload & { leave_request_id: number; chain_level_id: number }
  ) {
    const { data } = await api.post('/leave-request-approvals', payload);
    return data;
  },
  async updateApproval(id: number, payload: LeaveApprovalPayload) {
    const { data } = await api.put(`/leave-request-approvals/${id}`, payload);
    return data;
  },
};
