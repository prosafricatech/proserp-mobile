import { api } from '../../../../client';
import type { MyHrListParams, MyHrPage } from '../types';

// Port of live-repo humanResourcesServices.myHr*LoanRequest(s) / myHrLoanStatement
// (BFF: myHr/loanRequests/).

export type LoanRecoveryMode = 'installments' | 'fixed_amount';

export type LoanRequestApproval = {
  id?: number;
  chain_level_id?: number | null;
  approval_chain_level_id?: number | null;
  approval_chain_level?: { label?: string | null; role?: { name?: string } | null } | null;
  status?: string;
  status_label?: string;
  is_final?: boolean;
  amount_approved?: number | null;
  installments_approved?: number | null;
  recovery_mode?: LoanRecoveryMode;
  installment_amount_approved?: number | null;
  remarks?: string | null;
  approval_date?: string | null;
  creator?: { id?: number; name?: string } | null;
};

export type MyHrLoanRequest = {
  id: number;
  employee_id: number;
  amount: number;
  installments: number;
  recovery_mode?: LoanRecoveryMode;
  installment_amount_requested?: number | null;
  amount_approved: number | null;
  installments_approved: number | null;
  installment_amount: number | null;
  recovery_start_date?: string | null;
  reason: string | null;
  requested_at: string | null;
  status: string;
  status_label?: string;
  review_remarks: string | null;
  reviewed_at: string | null;
  disbursed_at: string | null;
  disbursed_by: { id: number; name: string } | null;
  disbursement_reference: string | null;
  payment?: { id: number; voucherNo?: string; narration?: string } | null;
  created_by: number;
  created_at: string;
  employee?: {
    first_name?: string;
    middle_name?: string;
    last_name?: string;
    employee_number?: string;
  } | null;
  department?: { id: number; name: string } | null;
  approval_chain?: {
    levels?: {
      id: number;
      position_index: number;
      label?: string | null;
      role?: { name?: string } | null;
    }[];
  } | null;
  approvals?: LoanRequestApproval[];
};

export type LoanRequestPayload = {
  amount: number | null;
  recovery_mode: LoanRecoveryMode;
  installments?: string;
  installment_amount_requested?: number | null;
  reason?: string | null;
};

export type LoanStatementRow = {
  type?: 'payroll' | 'manual_repayment';
  period_label: string;
  amount: number;
  running_balance: number;
  narration?: string | null;
  receipted_by?: string | null;
  loan_repayment_id?: number;
  receipt_id?: number | null;
};

export type LoanStatement = {
  loan: {
    employee_id: number;
    employee_number?: string | null;
    employee_name?: string | null;
    department?: string | null;
    status?: string;
    status_label?: string;
    recovery_mode?: string;
    amount_approved: number;
    installment_amount: number;
  };
  history: LoanStatementRow[];
  initiated_repayments?: {
    id: number;
    amount: number;
    narration?: string | null;
    requested_by?: string | null;
  }[];
  projection: LoanStatementRow[];
  skips?: {
    id: number;
    period_id: number;
    period_label: string | null;
    remarks: string | null;
    created_at: string | null;
  }[];
  summary: {
    amount_approved: number;
    amount_recovered: number;
    outstanding_balance: number;
    fully_recovered: boolean;
    projected_payoff: string | null;
  };
};

export const myHrLoanRequestsApi = {
  // Web: myHrLoanRequests → /api/humanResources/myHr/loanRequests → GET /me/loan-requests.
  async loanRequests(params: MyHrListParams & { status?: string }) {
    const { data } = await api.get<MyHrPage<MyHrLoanRequest>>('/me/loan-requests', { params });
    return data;
  },

  // Web: myHrAddLoanRequests → /api/humanResources/myHr/loanRequests/add →
  // POST /me/loan-requests.
  async addLoanRequest(payload: LoanRequestPayload) {
    const { data } = await api.post<{ message?: string }>('/me/loan-requests', payload);
    return data;
  },

  // Web: myHrUpdateLoanRequest → /api/humanResources/myHr/loanRequests/{id} →
  // PUT /me/loan-requests/{id}.
  async updateLoanRequest({ id, ...payload }: LoanRequestPayload & { id: number }) {
    const { data } = await api.put<{ message?: string }>(`/me/loan-requests/${id}`, payload);
    return data;
  },

  // Web: myHrLoanStatement → /api/humanResources/myHr/loanRequests/{id}/statement →
  // GET /me/loan-requests/{id}/statement.
  async loanStatement(id: number) {
    const { data } = await api.get<LoanStatement>(`/me/loan-requests/${id}/statement`);
    return data;
  },
};
