import { api } from '../../../client';

// ===== Shared report options =====

export type ReportLeaveTypeOption = { id: number; name: string };
export type ReportDepartmentOption = { id: number; name: string };

const unwrapList = <T>(data: T[] | { data: T[] } | null | undefined) =>
  Array.isArray(data) ? data : (data?.data ?? []);

// ===== Leave balances =====

export type LeaveBalanceRow = {
  employee_id: number;
  employee_number: string;
  employee_name: string;
  department: string | null;
  leave_type: string | null;
  allocated_days: number;
  used_days: number;
  remaining_days: number;
};

export type LeaveBalancesResponse = {
  year: number;
  rows: LeaveBalanceRow[];
  totals: {
    allocated_days: number;
    used_days: number;
    remaining_days: number;
    count: number;
  };
};

export type LeaveBalancesParams = {
  year: number;
  employee_id?: number;
  department_id?: number;
  leave_type_id?: number;
};

// ===== Leave renewals =====

export type LeaveRenewalAction = 'create' | 'update' | 'skip';

export type LeaveRenewalRow = {
  employee_id: number;
  employee_number: string;
  employee_name: string;
  department: string | null;
  action: LeaveRenewalAction;
  prior_allocation_id: number | null;
  prior_start_date: string | null;
  prior_end_date: string | null;
  prior_allocated_days: number | null;
  prior_used_days: number | null;
};

export type LeaveRenewalsPreview = {
  rows: LeaveRenewalRow[];
  new_cycle_start_date: string;
  would_create: number;
  would_update: number;
  would_skip: number;
};

export type LeaveRenewalScope = 'all' | 'active_contracts';
export type LeaveRenewalGender = '' | 'male' | 'female';

export type LeaveAllocationPreviewParams = {
  leaveTypeId: number;
  scope: LeaveRenewalScope;
  gender?: 'male' | 'female';
  start_date?: string;
};

export type LeaveAllocationApplyResult = {
  message?: string;
  created: number;
  updated: number;
  skipped: number;
};

// ===== Staff loans =====

export type StaffLoanRow = {
  loan_id: number;
  employee_id: number;
  employee_number: string;
  employee_name: string;
  department: string | null;
  status: string;
  status_label: string;
  requested_at: string | null;
  amount_approved: number;
  installment_amount: number;
  disbursed: boolean;
  amount_recovered: number;
  outstanding_balance: number;
  fully_recovered: boolean;
};

export type StaffLoansResponse = {
  rows: StaffLoanRow[];
  totals: {
    amount_approved: number;
    amount_recovered: number;
    outstanding_balance: number;
    count: number;
  };
};

export type StaffLoansParams = {
  employee_id?: number;
  department_id?: number;
  cost_center_id?: number;
  status?: string;
  only_outstanding?: boolean;
};

// Web: humanResourcesServices report calls → /api/humanResources/leave-reports/*,
// loan-reports/*, leave_types/* and leaveAllocations/bulk* BFF routes. The URLs below are the
// upstream backend paths those handlers forward to.
export const hrReportsApi = {
  // Web getAllLeaveTypes → /leave_types/all_leave_types → GET /leave-types.
  async allLeaveTypes() {
    const { data } = await api.get<ReportLeaveTypeOption[] | { data: ReportLeaveTypeOption[] }>(
      '/leave-types'
    );
    return unwrapList(data);
  },
  // Web DepartmentsProvider → /departments/all_departments → GET /departments.
  async allDepartments() {
    const { data } = await api.get<ReportDepartmentOption[] | { data: ReportDepartmentOption[] }>(
      '/departments'
    );
    return unwrapList(data);
  },

  async leaveBalances(params: LeaveBalancesParams) {
    const { data } = await api.get<LeaveBalancesResponse>('/leave-reports/balances', { params });
    return data;
  },
  async exportLeaveBalances(params: LeaveBalancesParams) {
    const { data } = await api.post<ArrayBuffer>(
      '/leave-reports/balances-excel',
      {},
      { params, responseType: 'arraybuffer' }
    );
    return data;
  },

  async staffLoans(params: StaffLoansParams) {
    const { data } = await api.get<StaffLoansResponse>('/loan-reports/staff-loans', { params });
    return data;
  },
  async exportStaffLoans(params: StaffLoansParams) {
    const { data } = await api.post<ArrayBuffer>(
      '/loan-reports/staff-loans-excel',
      {},
      { params, responseType: 'arraybuffer' }
    );
    return data;
  },

  // The BFF defaults scope to 'all' and drops an empty gender / start_date.
  async previewLeaveAllocation({
    leaveTypeId,
    scope,
    gender,
    start_date,
  }: LeaveAllocationPreviewParams) {
    const { data } = await api.get<LeaveRenewalsPreview>(
      `/leave-types/${leaveTypeId}/allocation-preview`,
      {
        params: {
          scope: scope || 'all',
          ...(gender ? { gender } : {}),
          ...(start_date ? { start_date } : {}),
        },
      }
    );
    return data;
  },
  async applyLeaveAllocation({
    leaveTypeId,
    ...payload
  }: LeaveAllocationPreviewParams & { force_update: boolean }) {
    const { data } = await api.post<LeaveAllocationApplyResult>(
      `/leave-types/${leaveTypeId}/apply-allocation`,
      payload
    );
    return data;
  },
  async bulkDeleteLeaveAllocations(ids: number[]) {
    const { data } = await api.delete<{ message?: string }>('/leave-allocations/bulk', {
      data: { ids },
    });
    return data;
  },
  async bulkUpdateLeaveAllocationsStartDate(payload: { ids: number[]; start_date: string }) {
    const { data } = await api.put<{ message?: string }>(
      '/leave-allocations/bulk/start-date',
      payload
    );
    return data;
  },
};
