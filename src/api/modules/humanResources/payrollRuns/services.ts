import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type { PayrollPeriod } from '../payrollPeriods/types';
import type { PayrollRun } from './types';

// Port of live-repo humanResourcesServices.js "PAYROLL RUNS" / "PAYSLIPS" sections. Every call
// goes straight to the upstream backend URL the Next BFF route (src/app/api/humanResources/
// payrollRuns/**, payrollRunApprovals/**) forwards to.

export type ApprovalDecision = 'approved' | 'rejected' | 'on hold';

// One employee line of POST /payroll-runs/{id}/preview (PayrollService::summarize rows).
export type PayrollPreviewLine = {
  label: string;
  amount: number;
  full_amount?: number | null;
  category?: string;
  [key: string]: unknown;
};

export type PayrollPreviewRow = {
  employee?: {
    id?: number;
    name?: string;
    employee_number?: string;
    [key: string]: unknown;
  };
  allowances?: PayrollPreviewLine[];
  deductions?: PayrollPreviewLine[];
  employer_contributions?: PayrollPreviewLine[];
  basic_salary?: number;
  full_basic_salary?: number | null;
  proration?: { active_days: number; total_days: number; factor?: number } | null;
  gross_salary?: number;
  net_salary?: number;
  paye?: number;
  taxable_income?: number;
  total_allowances?: number;
  total_deductions?: number;
  [key: string]: unknown;
};

export type PayrollPreviewTotals = {
  basic_salary?: number;
  employees?: number;
  gross_salary?: number;
  net_salary?: number;
  paye?: number;
  total_allowances?: number;
  total_deductions?: number;
};

export type PayrollPreviewResponse = {
  rows?: PayrollPreviewRow[];
  totals?: PayrollPreviewTotals | null;
  data?: { rows?: PayrollPreviewRow[]; totals?: PayrollPreviewTotals | null };
};

export type PayBalanceRow = {
  payslip_id: number;
  employee_id: number;
  employee_number: string;
  name: string;
  net_salary: number;
  paid_amount: number;
  balance_remaining: number;
};

export type PayableRow = {
  payable_type: 'deduction' | 'employer_contribution';
  type_id: number;
  label: string;
  accrued: number;
  settled: number;
  remaining: number;
};

export type PayrollPaymentRow = {
  id: number;
  voucher_no: string;
  transaction_date: string;
  narration: string;
  reference: string;
  amount: number;
  type: 'employee_payment' | 'payable_settlement';
};

export type PaymentItem = {
  journal_id: number;
  amount: number;
  employee_name?: string;
  label?: string;
};

export type PaymentDetail = {
  id?: number;
  voucher_no?: string;
  type?: PayrollPaymentRow['type'];
  transaction_date?: string;
  narration?: string;
  reference?: string;
  credit_ledger_id?: number;
  credit_ledger?: { id: number; name: string } | null;
  items?: PaymentItem[];
};

// GET /payroll-runs/{id}/salary-sheet (web salarySheetType.ts SalarySheetType).
export type SalarySheetEmployee = {
  employee_id: number;
  employee_number: string | null;
  name: string;
  bank_name: string | null;
  branch: string | null;
  bank_code: string | null;
  account_number: string | null;
  account_name: string | null;
  net_salary: number;
};

export type SalarySheetType = {
  run: {
    id: number;
    status: string;
    period: { year: number; month: number };
    cost_center?: { id?: number; name?: string } | null;
  };
  rows: SalarySheetEmployee[];
  total_net_salary: number;
  total_employees: number;
  employees_without_bank_account: number;
  zero_pay_employees?: { employee_id: number; employee_number: number; name: string }[];
};

// A payslip row of GET /payroll-runs/{id}/payslips (and run.payslips[]).
export type RunPayslip = {
  id: number;
  employee_id?: number;
  basic_salary?: number;
  full_basic_salary?: number | null;
  proration?: { active_days: number; total_days: number; factor?: number } | null;
  paye?: number;
  allowances?: PayrollPreviewLine[];
  deductions?: PayrollPreviewLine[];
  employer_contributions?: PayrollPreviewLine[];
  paid_amount?: number;
  balance_remaining?: number;
  employee?: {
    id?: number;
    name?: string;
    first_name?: string;
    middle_name?: string;
    last_name?: string;
    employee_number?: string;
    deleted_at?: string | null;
  } | null;
  employee_number?: string;
  [key: string]: unknown;
};

export type PostTransactionsPayload = {
  salary_expense_ledger_id: number;
  paye_payable_ledger_id: number;
  fallback_payable_ledger_id: number;
  transaction_date?: string;
};

type Message = { message?: string };

const post = async <T = Message>(path: string, payload?: object) => {
  const { data } = await api.post<T>(path, payload);
  return data;
};

const unwrap = <T>(data: T | { data: T }) =>
  (data && typeof data === 'object' && 'data' in (data as object)
    ? (data as { data: T }).data
    : data) as T;

export const payrollRunsApi = {
  // ---- Payroll periods for the list's period picker (getPayrollPeriodsList) ----
  async periods(params: { page: number; limit: number }) {
    const { data } = await api.get<PageResult<PayrollPeriod>>('/payroll-periods', { params });
    return data;
  },

  // ---- Runs ----
  async list(
    params: {
      page?: number;
      limit?: number;
      keyword?: string;
      payroll_period_id?: string | number;
      next_approval_role_id?: number | null;
      status?: string;
    } = {}
  ) {
    const { page = 1, limit = 20, ...query } = params;
    const { data } = await api.get<PageResult<PayrollRun>>('/payroll-runs', {
      params: { page, limit, ...query },
    });
    return data;
  },
  async show(id: number) {
    const { data } = await api.get<PayrollRun | { data: PayrollRun }>(`/payroll-runs/${id}`);
    return unwrap(data);
  },
  create: (payload: { payroll_period_id: number; cost_center_id: number | null }) =>
    post('/payroll-runs', payload),
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/payroll-runs/${id}`);
    return data;
  },
  finalize: (id: number) => post(`/payroll-runs/${id}/finalize`),
  preview: ({ id, employee_ids = null }: { id: number; employee_ids?: number[] | null }) =>
    post<PayrollPreviewResponse>(
      `/payroll-runs/${id}/preview`,
      Array.isArray(employee_ids) && employee_ids.length ? { employee_ids } : {}
    ),
  async payslips({
    payroll_run_id,
    ...params
  }: {
    payroll_run_id: number;
    page: number;
    limit: number;
    keyword?: string;
  }) {
    const { data } = await api.get<PageResult<RunPayslip>>(
      `/payroll-runs/${payroll_run_id}/payslips`,
      { params }
    );
    return data;
  },
  simulate: ({ id, employee_id }: { id: number; employee_id: number }) =>
    post<Record<string, unknown>>(`/payroll-runs/${id}/simulate`, { employee_id }),
  submit: ({ id, employee_ids = [] }: { id: number; employee_ids?: number[] }) =>
    post(
      `/payroll-runs/${id}/submit`,
      Array.isArray(employee_ids) && employee_ids.length ? { employee_ids } : {}
    ),
  approve: (id: number) => post(`/payroll-runs/${id}/approve`),
  withdraw: (id: number) => post(`/payroll-runs/${id}/withdraw`),
  complete: (id: number) => post(`/payroll-runs/${id}/complete`),
  reverseComplete: (id: number) => post(`/payroll-runs/${id}/reverse-complete`),
  reverseTransactions: (id: number) => post(`/payroll-runs/${id}/reverse-transactions`),
  postTransactions: ({ id, ...payload }: PostTransactionsPayload & { id: number }) =>
    post<Message & { journal_voucher?: { voucher_no?: string } }>(
      `/payroll-runs/${id}/post-transactions`,
      payload
    ),

  // ---- Chain approvals ----
  addApproval: (approval: {
    payroll_run_id: number;
    chain_level_id: number | undefined;
    status: ApprovalDecision;
    remarks: string;
    approval_date?: string;
  }) => post('/payroll-run-approvals', approval),
  async deleteApproval(id: number) {
    const { data } = await api.delete<Message>(`/payroll-run-approvals/${id}`);
    return data;
  },

  // ---- Payments ----
  pay: ({
    id,
    ...payload
  }: {
    id: number;
    credit_ledger_id: number;
    transaction_date?: string;
    payslip_payments?: { payslip_id: number; amount: number }[];
  }) => post(`/payroll-runs/${id}/pay`, payload),
  async payBalances(id: number) {
    const { data } = await api.get<{ rows?: PayBalanceRow[] }>(`/payroll-runs/${id}/pay-balances`);
    return data;
  },
  async payableSummary(id: number) {
    const { data } = await api.get<{ data?: PayableRow[] }>(`/payroll-runs/${id}/payable-summary`);
    return data;
  },
  payPayables: ({
    id,
    ...payload
  }: {
    id: number;
    credit_ledger_id: number;
    transaction_date?: string;
    settlements: { payable_type: PayableRow['payable_type']; type_id: number; amount: number }[];
  }) => post(`/payroll-runs/${id}/pay-payables`, payload),
  async payments(id: number) {
    const { data } = await api.get<{ data?: PayrollPaymentRow[] }>(`/payroll-runs/${id}/payments`);
    return data;
  },
  reversePayment: ({ id, payment_id }: { id: number; payment_id: number }) =>
    post(`/payroll-runs/${id}/reverse-payment`, { payment_id }),
  async paymentDetail({ id, paymentId }: { id: number; paymentId: number }) {
    const { data } = await api.get<PaymentDetail>(`/payroll-runs/${id}/payments/${paymentId}`);
    return data;
  },
  async updatePayment({
    id,
    paymentId,
    ...payload
  }: {
    id: number;
    paymentId: number;
    transaction_date?: string;
    narration?: string;
    credit_ledger_id?: number;
    items: { journal_id: number; amount: number }[];
  }) {
    const { data } = await api.put<Message>(`/payroll-runs/${id}/payments/${paymentId}`, payload);
    return data;
  },
  removePaymentItem: ({
    id,
    paymentId,
    journal_id,
  }: {
    id: number;
    paymentId: number;
    journal_id: number;
  }) => post(`/payroll-runs/${id}/payments/${paymentId}/remove-item`, { journal_id }),

  // ---- Salary sheet (bank transfer list) ----
  async bankTransferList(id: number) {
    const { data } = await api.get<SalarySheetType>(`/payroll-runs/${id}/salary-sheet`);
    return data;
  },
  // Web reads blob.type to pick .txt vs .xlsx; mobile reads the Content-Type header.
  async salaryBankFile(runId: number, format: string) {
    const response = await api.post<ArrayBuffer>(
      `/payroll-runs/${runId}/bank-file`,
      {},
      { params: { format }, responseType: 'arraybuffer' }
    );
    return {
      buffer: response.data,
      contentType: String(response.headers['content-type'] ?? ''),
    };
  },
};
