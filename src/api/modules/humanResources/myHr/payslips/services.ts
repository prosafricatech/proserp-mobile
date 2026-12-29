import { api } from '../../../../client';
import type { MyHrContract } from '../contracts/services';
import type { MyHrListParams, MyHrPage } from '../types';

// Port of live-repo humanResourcesServices.myHrPayslipsList / myHrPayslip (BFF: myHr/payslips)
// plus the payroll-period options the payslips filter uses.

export type PayrollPeriod = {
  id: number;
  year: number;
  month: number;
  status: string;
  remarks: string | null;
};

export type MyHrPayslipListItem = {
  id: number;
  payroll_run_id: number;
  employee_id: number;
  employee_contract_id: number;
  basic_salary: number;
  paye: number;
  paid_amount: number;
  balance_remaining: number;
  contract: MyHrContract | null;
  run: {
    id: number;
    payroll_period_id: number;
    status: string;
    status_label: string;
    period: { id: number; year: number; month: number } | null;
  } | null;
};

export type PayslipLine = { label: string; amount: number; full_amount?: number | null };

// GET /me/payslips/{id}; web types it as Record<string, unknown> and reads these keys.
export type MyHrPayslipDetail = {
  id: number;
  basic_salary?: number;
  full_basic_salary?: number;
  paye?: number;
  proration?: { active_days: number; total_days: number } | null;
  allowances?: PayslipLine[];
  deductions?: PayslipLine[];
  employer_contributions?: PayslipLine[];
  payroll_period?: string | { year: number; month: number } | null;
  run?: { period?: { year: number; month: number } | null } | null;
  employee?: { name?: string; employee_number?: string } | null;
  employee_number?: string | null;
};

export const myHrPayslipsApi = {
  // Web: myHrPayslipsList → /api/humanResources/myHr/payslips → GET /me/payslips.
  async payslips(params: MyHrListParams & { payroll_period_id?: string }) {
    const { data } = await api.get<MyHrPage<MyHrPayslipListItem>>('/me/payslips', { params });
    return data;
  },

  // Web: myHrPayslip → /api/humanResources/myHr/payslips/{id} → GET /me/payslips/{id}.
  async payslip(id: number) {
    const { data } = await api.get<MyHrPayslipDetail>(`/me/payslips/${id}`);
    return data;
  },

  // Web: getPayrollPeriodsList({ page: 1, limit: 200 }) → /api/humanResources/payrollPeriods →
  // GET /payroll-periods.
  async payrollPeriods() {
    const { data } = await api.get<MyHrPage<PayrollPeriod>>('/payroll-periods', {
      params: { page: 1, limit: 200 },
    });
    return data;
  },
};
