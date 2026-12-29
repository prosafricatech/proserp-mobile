// Types and pure helpers for the payroll-period Adjustments tab.
// Port of the interfaces at the top of live-repo payrollPeriods/tabs/PayrollPeriodAdjustmentsTab.tsx.
import dayjs from 'dayjs';
import { getErrorMessage } from '../../../../../api/client';
import { dictionary } from '../../../../../i18n';

const t = dictionary.hr.payrollPeriods;

export interface AdjustmentEmployee {
  id: number;
  employee_number: string;
  first_name: string;
  last_name: string;
}

export interface PeriodAllowance {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  allowance_type_id: number;
  amount: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
  allowance_type?: { id: number; name: string };
  allowanceType?: { id: number; name: string };
}

export interface PeriodDeduction {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  deduction_type_id: number;
  amount: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
  deduction_type?: { id: number; name: string };
  deductionType?: { id: number; name: string };
}

export interface OvertimeTypeOption {
  id: number;
  name: string;
  multiplier: number;
}

export interface PeriodOvertime {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  overtime_type_id: number;
  date: string;
  hours: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
  // Laravel snake-cases relation names, so overtimeType() arrives as overtime_type.
  overtime_type?: OvertimeTypeOption;
}

export interface PeriodAbsence {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  date: string;
  hours: number;
  hourly_rate: number | null;
  amount: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
}

export interface LeaveTypeOption {
  id: number;
  name: string;
}

export interface PeriodLeaveEncashment {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  leave_type_id: number;
  days_bought: number;
  amount: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
  leave_type?: { id: number; name: string };
}

export interface PeriodAdjustments {
  allowances: PeriodAllowance[];
  deductions: PeriodDeduction[];
  overtime: PeriodOvertime[];
  absences: PeriodAbsence[];
  leaveEncashments: PeriodLeaveEncashment[];
}

export interface ImportResult {
  message: string;
  imported: number;
  skipped: number;
  errors: { row: number; error: string; message?: string }[];
}

export type BatchResult = ImportResult;

export type AdjustmentKind = 'allowance' | 'deduction';
export type DeletableKind = AdjustmentKind | 'overtime' | 'absence' | 'leaveEncashment';

export const emptyAdjustments: PeriodAdjustments = {
  allowances: [],
  deductions: [],
  overtime: [],
  absences: [],
  leaveEncashments: [],
};

// Web getApiErrorMessage(): validation_errors first, then message, then the fallback.
export const apiErrorMessage = (error: unknown) =>
  getErrorMessage(error, t.adjustmentsTab.somethingWentWrong);

export const employeeLine = (employee?: AdjustmentEmployee | null) =>
  `${employee?.employee_number || t.common.notAvailable} — ${employee?.first_name || ''} ${
    employee?.last_name || ''
  }`;

export const adjustmentTypeName = (
  item: PeriodAllowance | PeriodDeduction,
  kind: AdjustmentKind
) =>
  kind === 'allowance'
    ? (item as PeriodAllowance).allowance_type?.name ||
      (item as PeriodAllowance).allowanceType?.name ||
      t.common.notAvailable
    : (item as PeriodDeduction).deduction_type?.name ||
      (item as PeriodDeduction).deductionType?.name ||
      t.common.notAvailable;

export const overtimeTypeLabel = (type: OvertimeTypeOption) =>
  `${type.name} (${Number(type.multiplier).toFixed(2)}x)`;

// Web filter*Entries(): case-insensitive match over the employee number/name plus extras.
export const matchesSearch = (
  employee: AdjustmentEmployee | undefined,
  extras: (string | null | undefined)[],
  query: string
) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [employee?.employee_number, employee?.first_name, employee?.last_name, ...extras]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(q);
};

export const totalLabel = (shown: number, all: number) =>
  (shown !== all ? t.adjustmentsTab.totalOf : t.adjustmentsTab.total)
    .replace('{count}', String(shown))
    .replace('{all}', String(all));

export const entryDate = (value: string) => dayjs(value).format('DD MMM YYYY');

// Bounds of the period's month; dated entries must fall within it.
export const periodBounds = (year: number, month: number) => {
  const periodStart = dayjs(new Date(year, month - 1, 1));
  const periodEnd = periodStart.endOf('month');
  // Today, clamped into the period.
  const defaultDate = () => {
    const today = dayjs();
    if (today.isAfter(periodEnd)) return periodEnd.toISOString();
    if (today.isBefore(periodStart)) return periodStart.toISOString();
    return today.toISOString();
  };
  return { periodStart, periodEnd, defaultDate };
};

export const roundMoney = (value: number) => Math.round(value * 100) / 100;
