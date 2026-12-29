import type {
  MyHrPayslipDetail,
  PayslipLine,
} from '../../../api/modules/humanResources/myHr/payslips/services';

// Port of live-repo humanResources/payrollRuns/payrollUtils.ts.

export const formatMoney = (value: number) => Number(value || 0).toLocaleString();

const DEFAULT_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// "July 2026" from a payslip's period, whether pre-formatted or the run's { year, month }.
export const formatPayslipPeriod = (
  payslip: Pick<MyHrPayslipDetail, 'payroll_period' | 'run'> | null | undefined,
  monthNames: string[] = DEFAULT_MONTH_NAMES
): string => {
  if (typeof payslip?.payroll_period === 'string' && payslip.payroll_period) {
    return payslip.payroll_period;
  }
  const period =
    (typeof payslip?.payroll_period === 'object' ? payslip.payroll_period : null) ||
    payslip?.run?.period;
  const year = period?.year;
  const month = period?.month;
  if (!year || !month) return '-';
  const monthName = month >= 1 && month <= 12 ? monthNames[month - 1] : month;
  return `${monthName} ${year}`;
};

type NamedEmployee = {
  name?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
};

export const getEmployeeName = (employee: NamedEmployee | null | undefined) => {
  if (!employee) return '';
  return (
    employee.name ||
    [employee.first_name, employee.middle_name, employee.last_name].filter(Boolean).join(' ') ||
    ''
  );
};

const sum = (lines?: PayslipLine[]) =>
  Array.isArray(lines) ? lines.reduce((total, item) => total + (item.amount || 0), 0) : 0;

export const calculateTotalAllowances = (allowances?: PayslipLine[]) => sum(allowances);

// PAYE is also stored as a deduction row, so Total Deductions is the true total.
export const calculateTotalDeductions = (deductions?: PayslipLine[]) => sum(deductions);

export const calculateGrossSalary = (basicSalary: number, allowances?: PayslipLine[]) =>
  (basicSalary || 0) + calculateTotalAllowances(allowances);

// PAYE is already inside deductions; subtracting it again would double-count it.
export const calculateNetSalary = (
  basicSalary: number,
  allowances?: PayslipLine[],
  deductions?: PayslipLine[]
) => calculateGrossSalary(basicSalary, allowances) - calculateTotalDeductions(deductions);

// Web statusColor() for payroll run statuses, mapped onto the palette roles.
export type PayrollTone = 'success' | 'warning' | 'error' | 'default' | 'info';

export const statusTone = (status: string): PayrollTone => {
  switch (status?.toLowerCase()) {
    case 'finalized':
    case 'approved':
    case 'paid':
      return 'success';
    case 'submitted':
    case 'processing':
    case 'partially_paid':
      return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default:
      return 'info';
  }
};

// Web processPayslips(): each payslip with its totals worked out from its own lines.
export const processPayslips = <
  P extends { basic_salary?: number; allowances?: PayslipLine[]; deductions?: PayslipLine[] },
>(
  payslips: P[]
) =>
  payslips.map((payslip) => {
    const allowances = payslip.allowances || [];
    const deductions = payslip.deductions || [];
    const basicSalary = payslip.basic_salary || 0;
    return {
      ...payslip,
      total_allowances: calculateTotalAllowances(allowances),
      total_deductions: calculateTotalDeductions(deductions),
      gross_salary: calculateGrossSalary(basicSalary, allowances),
      net_salary: calculateNetSalary(basicSalary, allowances, deductions),
    };
  });
