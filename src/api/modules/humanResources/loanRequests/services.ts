import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type {
  LoanRecoveryMode,
  LoanStatement,
  MyHrLoanRequest,
} from '../myHr/loanRequests/services';

export type {
  LoanRecoveryMode,
  LoanRequestApproval,
  LoanStatement,
} from '../myHr/loanRequests/services';

export type LoanRepayment = {
  id: number;
  amount: number;
  narration?: string | null;
  status: string;
};

// HR view of a loan request (web LoanRequestType): the My HR shape plus the fields the HR
// actions gate on.
export type HrLoanRequest = MyHrLoanRequest & {
  approval_chain_id?: number | null;
  reviewed_by?: number | null;
  cancelled_by?: number | null;
  payment_id?: number | null;
  outstanding_balance?: number | null;
  initiated_repayments_count?: number | null;
  repayments?: LoanRepayment[];
};

export type HrLoanRequestPayload = {
  employee_id: number | null;
  amount: number | null;
  recovery_mode: LoanRecoveryMode;
  installments?: string;
  installment_amount_requested?: number | null;
  reason?: string | null;
  requested_at?: string | null;
  recovery_start_date?: string | null;
};

export type LoanDecisionStatus = 'approved' | 'rejected' | 'on hold';

export type LoanChainDecisionPayload = {
  loan_request_id: number;
  chain_level_id: number;
  status: LoanDecisionStatus;
  amount_approved?: number;
  recovery_mode?: LoanRecoveryMode;
  installments_approved?: number;
  installment_amount_approved?: number;
  remarks: string;
  approval_date?: string;
  recovery_start_date?: string;
};

export type LoanDirectDecisionPayload = {
  id: number;
  amount_approved?: number;
  recovery_mode?: LoanRecoveryMode;
  installments_approved?: number;
  installment_amount_approved?: number;
  remarks?: string;
  reviewed_at?: string;
  recovery_start_date?: string;
};

export type HrLoanStatement = LoanStatement;

export type PayrollPeriodOption = { id: number; month: number; year: number };

const post = async (path: string, payload?: object) => {
  const { data } = await api.post<{ message?: string }>(path, payload);
  return data;
};

// Web: humanResourcesServices loan calls → /api/humanResources/loanRequests/*,
// loanRepayments/* BFF routes, which forward to /loan-requests, /loan-request-approvals and
// /loan-repayments.
export const loanRequestsApi = {
  async list(params: {
    page: number;
    limit: number;
    keyword?: string;
    status?: string | null;
    disbursed?: number;
    employee_id?: number | null;
    next_approval_role_id?: number | null;
  }) {
    const { data } = await api.get<PageResult<HrLoanRequest>>('/loan-requests', { params });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<HrLoanRequest | { data: HrLoanRequest }>(`/loan-requests/${id}`);
    return (
      'data' in (data as object) ? (data as { data: HrLoanRequest }).data : data
    ) as HrLoanRequest;
  },
  create: (payload: HrLoanRequestPayload) => post('/loan-requests', payload),
  async update({ id, ...payload }: HrLoanRequestPayload & { id: number }) {
    const { data } = await api.put<{ message?: string }>(`/loan-requests/${id}`, payload);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/loan-requests/${id}`);
    return data;
  },
  cancel: (id: number) => post(`/loan-requests/${id}/cancel`, {}),
  chainDecision: (payload: LoanChainDecisionPayload) => post('/loan-request-approvals', payload),
  approve: ({ id, ...payload }: LoanDirectDecisionPayload) =>
    post(`/loan-requests/${id}/approve`, payload),
  reject: ({ id, ...payload }: LoanDirectDecisionPayload) =>
    post(`/loan-requests/${id}/reject`, payload),
  disburse: ({
    id,
    ...payload
  }: {
    id: number;
    credit_ledger_id: number;
    disbursed_at?: string;
    reference?: string;
  }) => post(`/loan-requests/${id}/disburse`, payload),
  markDisbursed: ({ id, ...payload }: { id: number; reference?: string; disbursed_at?: string }) =>
    post(`/loan-requests/${id}/mark-disbursed`, payload),
  reverseApproval: (id: number) => post(`/loan-requests/${id}/reverse-approval`),
  reverseRejection: (id: number) => post(`/loan-requests/${id}/reverse-rejection`),
  reverseCancellation: (id: number) => post(`/loan-requests/${id}/reverse-cancellation`),
  reverseDisbursement: (id: number) => post(`/loan-requests/${id}/reverse-disbursement`),
  initiateRepayment: ({ id, ...payload }: { id: number; amount: number; narration?: string }) =>
    post(`/loan-requests/${id}/repayments`, payload),
  receiptRepayment: ({
    id,
    ...payload
  }: {
    id: number;
    debit_ledger_id: number;
    receipted_at?: string;
    reference?: string;
  }) => post(`/loan-repayments/${id}/receipt`, payload),
  reverseRepaymentReceipt: (id: number) => post(`/loan-repayments/${id}/reverse-receipt`),
  async statement(id: number) {
    const { data } = await api.get<HrLoanStatement>(`/loan-requests/${id}/statement`);
    return data;
  },
  skipRecovery: ({ id, ...payload }: { id: number; payroll_period_id: number; remarks?: string }) =>
    post(`/loan-requests/${id}/skip-recovery`, payload),
  async unskipRecovery({ id, skipId }: { id: number; skipId: number }) {
    const { data } = await api.delete<{ message?: string }>(
      `/loan-requests/${id}/skip-recovery/${skipId}`
    );
    return data;
  },
  // Web getPayrollPeriodsList({ limit: 100 }) for the skip-recovery period picker.
  async payrollPeriods() {
    const { data } = await api.get<PageResult<PayrollPeriodOption>>('/payroll-periods', {
      params: { page: 1, limit: 100 },
    });
    return data;
  },
};
