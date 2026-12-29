// Port of the payroll-period calls in live-repo humanResourcesServices.js. Web calls Next BFF
// routes under /api/humanResources/payrollPeriods/** and /api/humanResources/payroll-reports/**;
// the upstream backend URLs those route handlers forward to are used here directly.
import { api } from '../../../client';
import { toFormData, type PickedFile } from '../../../upload';
import type { PageResult } from '../../masters/types';
import type { PayrollRun } from '../payrollRuns/types';
import { toDownloadedFile } from './download';
import type { PayrollPeriod } from './types';

type Message = { message?: string; [key: string]: any };
type Params = Record<string, unknown>;

// Excel/bank-file endpoints answer with bytes, not JSON.
const postForFile = async (url: string, params?: Params) =>
  toDownloadedFile(await api.post<ArrayBuffer>(url, {}, { params, responseType: 'arraybuffer' }));

// axios serialises arrays as cost_center_ids[]=1&cost_center_ids[]=2, matching web's BFF hop.
const reportParams = (params: Params & { cost_center_ids?: number[] }) => {
  const { cost_center_ids = [], ...rest } = params;
  return { ...rest, ...(cost_center_ids?.length ? { cost_center_ids } : {}) };
};

// Web LogAbsenceRangeDialog buildPayload: one employee absent for each day of a date range.
export type AbsenceRangePayload = {
  payroll_period_id: number;
  employee_id: number;
  from_date: string;
  to_date: string;
  hours: number;
  remarks?: string;
  skip_saturdays: boolean;
  skip_sundays: boolean;
  skip_public_holidays: boolean;
  dry_run: boolean;
};

// The fields web LogAbsenceRangeDialog reads from the range response.
export type AbsenceRangeResponse = {
  message?: string;
  dry_run?: boolean;
  days: number;
  total_hours: number;
  total_amount: number | string;
  dates: string[];
  skipped: {
    saturdays: string[];
    sundays: string[];
    public_holidays: string[];
    already_logged: string[];
  };
};

export type PayrollPeriodPayload = {
  id?: number;
  year: number;
  month: number;
  remarks?: string | null;
};

export const payrollPeriodsApi = {
  // ---- Periods ----
  // GET /payroll-periods (web getPayrollPeriodsList: page, limit, keyword).
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<PayrollPeriod>>('/payroll-periods', { params });
    return data;
  },
  // Web showPayrollPeriod → BFF → /payroll-periods/{id}/runs-with-details ({ period, runs }).
  async show(id: number) {
    const { data } = await api.get<any>(`/payroll-periods/${id}/runs-with-details`);
    return data;
  },
  async create(values: PayrollPeriodPayload) {
    const { data } = await api.post<Message>('/payroll-periods', values);
    return data;
  },
  async update(values: PayrollPeriodPayload & { id: number }) {
    const { data } = await api.put<Message>(`/payroll-periods/${values.id}`, values);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/payroll-periods/${id}`);
    return data;
  },

  // ---- Runs of a period (web getPayrollRunsList({ payroll_period_id })) ----
  async runs(params: Params & { payroll_period_id: number }) {
    const { page = 1, limit = 20, ...rest } = params;
    const { data } = await api.get<PageResult<PayrollRun>>('/payroll-runs', {
      params: { page, limit, ...rest },
    });
    return data;
  },

  // ---- Statutory schedule ----
  async statutorySchedule(periodId: number) {
    const { data } = await api.get<any>(`/payroll-periods/${periodId}/statutory-schedule`);
    return data;
  },
  async statutoryScheduleExcel(
    periodId: number,
    { section = 'all', typeId }: { section?: string; typeId?: number } = {}
  ) {
    const params: Params = { section };
    if (typeId) params.type_id = typeId;
    return postForFile(`/payroll-periods/${periodId}/statutory-schedule-excel`, params);
  },

  // ---- Adjustments (allowances, deductions, absences, overtime, leave encashments) ----
  async adjustmentReview(periodId: number, params: Params = {}) {
    const { data } = await api.get<any>(`/payroll-periods/${periodId}/adjustments`, { params });
    return data;
  },
  downloadAdjustmentTemplate: () => postForFile('/payroll-periods-adjustments-template'),
  async importAdjustments(periodId: number, file: PickedFile) {
    const { data } = await api.post<any>(
      `/payroll-periods/${periodId}/adjustments/import`,
      toFormData({ adjustments_excel: file }),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return data;
  },
  async addAllowance(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-allowances', payload);
    return data;
  },
  async addAllowanceBatch(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-allowances/batch', payload);
    return data;
  },
  async updateAllowance(payload: Params & { id: number }) {
    const { data } = await api.put<Message>(`/payroll-period-allowances/${payload.id}`, payload);
    return data;
  },
  async deleteAllowance(id: number) {
    const { data } = await api.delete<Message>(`/payroll-period-allowances/${id}`);
    return data;
  },
  async addDeduction(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-deductions', payload);
    return data;
  },
  async addDeductionBatch(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-deductions/batch', payload);
    return data;
  },
  async updateDeduction(payload: Params & { id: number }) {
    const { data } = await api.put<Message>(`/payroll-period-deductions/${payload.id}`, payload);
    return data;
  },
  async deleteDeduction(id: number) {
    const { data } = await api.delete<Message>(`/payroll-period-deductions/${id}`);
    return data;
  },
  async addAbsence(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-absences', payload);
    return data;
  },
  async addAbsenceBatch(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-absences/batch', payload);
    return data;
  },
  // Web: addPeriodAbsenceRange → /api/humanResources/payrollPeriods/period-adjustments-template/
  // absences/add-range → POST /payroll-period-absences/range (body forwarded as is).
  async addAbsenceRange(payload: AbsenceRangePayload) {
    const { data } = await api.post<AbsenceRangeResponse | { data: AbsenceRangeResponse }>(
      '/payroll-period-absences/range',
      payload
    );
    return data;
  },
  async updateAbsence(payload: Params & { id: number }) {
    const { data } = await api.put<Message>(`/payroll-period-absences/${payload.id}`, payload);
    return data;
  },
  async deleteAbsence(id: number) {
    const { data } = await api.delete<Message>(`/payroll-period-absences/${id}`);
    return data;
  },
  async absenceHourlyRate(employeeId: number) {
    const { data } = await api.get<any>('/payroll-period-absences/hourly-rate', {
      params: { employee_id: employeeId },
    });
    return data;
  },
  async addOvertime(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-overtimes', payload);
    return data;
  },
  async addOvertimeBatch(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-overtimes/batch', payload);
    return data;
  },
  async updateOvertime(payload: Params & { id: number }) {
    const { data } = await api.put<Message>(`/payroll-period-overtimes/${payload.id}`, payload);
    return data;
  },
  async deleteOvertime(id: number) {
    const { data } = await api.delete<Message>(`/payroll-period-overtimes/${id}`);
    return data;
  },
  async addLeaveEncashment(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-leave-encashments', payload);
    return data;
  },
  async deleteLeaveEncashment(id: number) {
    const { data } = await api.delete<Message>(`/payroll-period-leave-encashments/${id}`);
    return data;
  },
  async leaveEncashmentDailyRate(employeeId: number) {
    const { data } = await api.get<any>('/payroll-period-leave-encashments/daily-rate', {
      params: { employee_id: employeeId },
    });
    return data;
  },
  // Web getAllLeaveTypes → /leave-types; getLeaveAllocationsList → /leave-allocations.
  async allLeaveTypes() {
    const { data } = await api.get<any>('/leave-types');
    return data;
  },
  async leaveAllocations(params: Params = {}) {
    const { page = 1, limit = 20, ...rest } = params;
    const { data } = await api.get<any>('/leave-allocations', {
      params: { page, limit, ...rest },
    });
    return data;
  },

  // ---- Salary advances ----
  async advances(periodId: number) {
    const { data } = await api.get<any>(`/payroll-periods/${periodId}/advances`);
    return data;
  },
  async addAdvanceBatch(payload: Params) {
    const { data } = await api.post<Message>('/payroll-period-advances/batch', payload);
    return data;
  },
  async updateAdvance(payload: Params & { id: number }) {
    const { data } = await api.put<Message>(`/payroll-period-advances/${payload.id}`, payload);
    return data;
  },
  async deleteAdvance(id: number) {
    const { data } = await api.delete<Message>(`/payroll-period-advances/${id}`);
    return data;
  },
  downloadAdvancesTemplate: () => postForFile('/payroll-periods-advances-template'),
  async importAdvances(periodId: number, file: PickedFile) {
    const { data } = await api.post<any>(
      `/payroll-periods/${periodId}/advances/import`,
      toFormData({ advances_excel: file }),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return data;
  },
  async advanceTransferSheet(periodId: number) {
    const { data } = await api.get<any>(`/payroll-periods/${periodId}/advances/transfer-sheet`);
    return data;
  },
  advanceTransferSheetExcel: (periodId: number) =>
    postForFile(`/payroll-periods/${periodId}/advances/transfer-sheet-excel`),
  advancesBankFile: (periodId: number, format: string) =>
    postForFile(`/payroll-periods/${periodId}/advances/bank-file`, { format }),
  async payAdvances({ id, ...payload }: Params & { id: number }) {
    const { data } = await api.post<Message>(`/payroll-periods/${id}/advances/pay`, payload);
    return data;
  },
  async reverseAdvancesPayment({ id, ...payload }: Params & { id: number }) {
    const { data } = await api.post<Message>(
      `/payroll-periods/${id}/advances/reverse-payment`,
      payload
    );
    return data;
  },
  async markAdvancesPaid({ id, ...payload }: Params & { id: number }) {
    const { data } = await api.post<Message>(`/payroll-periods/${id}/advances/mark-paid`, payload);
    return data;
  },
  async reverseAdvancesMarkPaid(id: number) {
    const { data } = await api.post<Message>(`/payroll-periods/${id}/advances/reverse-mark-paid`);
    return data;
  },

  // ---- Payroll reports (comparison / salary components summary) ----
  async comparison(params: Params & { cost_center_ids?: number[] }) {
    const { data } = await api.get<any>('/payroll-reports/comparison', {
      params: reportParams(params),
    });
    return data;
  },
  comparisonExcel: (params: Params & { cost_center_ids?: number[] }) =>
    postForFile('/payroll-reports/comparison-excel', reportParams(params)),
  async salaryComponentsSummary(params: Params & { cost_center_ids?: number[] }) {
    const { data } = await api.get<any>('/payroll-reports/salary-components-summary', {
      params: reportParams(params),
    });
    return data;
  },
  salaryComponentsSummaryExcel: (params: Params & { cost_center_ids?: number[] }) =>
    postForFile('/payroll-reports/salary-components-summary-excel', reportParams(params)),
};
