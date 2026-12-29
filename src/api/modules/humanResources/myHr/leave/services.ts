import { api } from '../../../../client';
import type { MyHrListParams, MyHrPage } from '../types';

// Port of live-repo humanResourcesServices.myHrLeave* (BFF: myHr/leave/) plus the leave-type
// options the leave request form uses.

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
  carry_forward_expires_at?: string | null;
  leave_type?: { id: number; name: string } | null;
};

export type LeaveTypeOption = {
  id: number;
  name: string;
  days_per_year: number;
  excludes_saturday?: boolean;
  excludes_sunday?: boolean;
};

export type LeaveRequestApproval = {
  id?: number;
  chain_level_id?: number | null;
  approval_chain_level_id?: number | null;
  label?: string | null;
  status?: string;
  status_label?: string;
  is_final?: boolean;
  days_approved?: number | null;
  approved_start_date?: string | null;
  approved_end_date?: string | null;
  remarks?: string | null;
  approval_date?: string | null;
  creator?: { id?: number; name?: string } | null;
};

export type LeaveRequest = {
  id: number;
  employee_id: number;
  leave_type_id: number;
  start_date: string;
  end_date: string;
  days_requested: number;
  days_granted?: number | null;
  reason?: string | null;
  status: string;
  status_label?: string;
  approval_chain_id?: number | null;
  created_by?: number;
  reviewed_at?: string | null;
  review_remarks?: string | null;
  employee?: {
    id: number;
    first_name: string;
    middle_name?: string;
    last_name: string;
    employee_number?: string;
  } | null;
  leave_type?: {
    id: number;
    name: string;
    excludes_saturday?: boolean;
    excludes_sunday?: boolean;
  } | null;
  approval_chain?: {
    id?: number;
    levels?: {
      id: number;
      position_index?: number;
      label?: string | null;
      level_name?: string;
      role?: { id?: number; name?: string } | null;
    }[];
  } | null;
  approvals?: LeaveRequestApproval[];
  leave_balance?: {
    has_allocation: boolean;
    start_date?: string | null;
    end_date?: string | null;
    allocated_days: number;
    used_days: number;
    carried_forward_days: number;
    carry_forward_expires_at: string | null;
    remaining_days: number;
  };
};

export type LeaveRequestPayload = {
  leave_type_id: number;
  start_date: string;
  end_date: string;
  days_requested: number;
  reason?: string;
};

export const myHrLeaveApi = {
  // Web: myHrLeaveBalances → /api/humanResources/myHr/leave/leaveBalances →
  // GET /me/leave-allocations.
  async leaveBalances(params: MyHrListParams & { year?: string }) {
    const { data } = await api.get<MyHrPage<LeaveAllocation>>('/me/leave-allocations', {
      params,
    });
    return data;
  },

  // Web: myHrLeaveRequests → /api/humanResources/myHr/leave/leaveRequests →
  // GET /me/leave-requests.
  async leaveRequests(params: MyHrListParams & { status?: string }) {
    const { data } = await api.get<MyHrPage<LeaveRequest>>('/me/leave-requests', { params });
    return data;
  },

  // Web: myHrShowLeaveRequest → /api/humanResources/myHr/leave/leaveRequests/{id} →
  // GET /me/leave-requests/{id}.
  async leaveRequest(id: number) {
    const { data } = await api.get<LeaveRequest>(`/me/leave-requests/${id}`);
    return data;
  },

  // Web: myHrAddLeaveRequests → /api/humanResources/myHr/leave/leaveRequests/add →
  // POST /me/leave-requests.
  async addLeaveRequest(payload: LeaveRequestPayload) {
    const { data } = await api.post<{ message?: string }>('/me/leave-requests', payload);
    return data;
  },

  // Web: getLeaveTypesList({ page: 1, limit: 200 }) → /api/humanResources/leave_types →
  // GET /leave-types.
  async leaveTypes() {
    const { data } = await api.get<MyHrPage<LeaveTypeOption>>('/leave-types', {
      params: { page: 1, limit: 200 },
    });
    return data;
  },
};
