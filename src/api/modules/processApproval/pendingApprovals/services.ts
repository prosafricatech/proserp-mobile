import { api } from '../../../client';

// Records waiting on the signed-in user's approval, per type (live-repo
// usePendingApprovalCounts.ts → backend GET /pending-approvals/counts).
export type PendingApprovalCounts = {
  requisitions: number;
  retirements: number;
  leave_requests: number;
  loan_requests: number;
  payroll_runs: number;
};

export type PendingApprovalResponse = {
  counts: PendingApprovalCounts;
  total: number;
};

export const EMPTY_PENDING_APPROVALS: PendingApprovalResponse = {
  counts: { requisitions: 0, retirements: 0, leave_requests: 0, loan_requests: 0, payroll_runs: 0 },
  total: 0,
};

export const pendingApprovalsApi = {
  async counts() {
    const { data } = await api.get<PendingApprovalResponse | null>('/pending-approvals/counts');
    return data ?? EMPTY_PENDING_APPROVALS;
  },
};
