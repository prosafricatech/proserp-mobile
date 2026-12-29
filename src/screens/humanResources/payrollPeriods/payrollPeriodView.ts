// Data shape and calculations shared by PayrollPeriodNewViewDialog, its PDF (HTML) and the
// Excel export. Ported from the helpers duplicated across live-repo PayrollPeriodNewViewDialog,
// PayrollPeriodPDF and lib/excel/exporters/PayrollPeriod.
import { dictionary } from '../../../i18n';

const t = dictionary.hr.payrollPeriods;

// Zero-based month keys, as the web dialog / PDF index them.
export const MONTH_KEYS_0 = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export type PeriodPayslip = {
  id: number;
  allowances?: any[];
  deductions?: any[];
  employer_contributions?: any[];
  basic_salary?: number;
  paye?: number;
  contract?: {
    id?: number;
    basic_salary?: number;
    designation?: { title?: string };
  } | null;
  employee?: {
    id?: number;
    first_name?: string;
    last_name?: string;
    employee_number?: string;
  } | null;
  [key: string]: any;
};

export type PeriodRun = {
  id: number;
  cost_center?: { id?: number; name?: string } | null;
  cost_center_id?: number;
  payslips: PeriodPayslip[];
  status?: string;
  [key: string]: any;
};

export type PeriodViewData = {
  period?: { id: number; month: number; remarks?: string; year: number };
  runs?: PeriodRun[];
  hasTypes?: { hasAllowances: boolean; hasDeductions: boolean; hasContributions: boolean };
  employeeTypes?: {
    employeeDeductions: any[];
    employeeAllowances: any[];
    employeecontributions: any[];
  };
  uniqueTypes?: {
    unique_deductions_types: any[];
    unique_allowances_types: any[];
    unique_contributions_types: any[];
  };
  isLoading?: boolean;
};

export type PeriodEmployee = {
  id?: number;
  first_name?: string;
  last_name?: string;
  employee_number?: string;
  basic_salary: number;
  allwances: any[];
  deductions: any[];
  employer_contributions: any[];
  paye: number;
  slipIndex: number;
};

// WEB-QUIRK kept: basic salary comes from the contract, not the payslip snapshot, and the
// misspelt `allwances` key is carried through as on web.
export const buildPeriodEmployees = (run: PeriodRun): PeriodEmployee[] =>
  (run.payslips ?? []).map((slip, idx) => ({
    ...(slip.employee ?? {}),
    basic_salary: slip.contract?.basic_salary ?? 0,
    allwances: slip.allowances ?? [],
    deductions: slip.deductions ?? [],
    employer_contributions: slip.employer_contributions ?? [],
    paye: slip.paye ?? 0,
    slipIndex: idx,
  }));

const sumAmounts = (items: any[]) =>
  (items ?? []).reduce((sum: number, item: any) => sum + (item?.amount ?? 0), 0);

export function employeeComputedTotals(employee: PeriodEmployee) {
  const grossSalary = employee.basic_salary + sumAmounts(employee.allwances);
  const netPay = grossSalary - sumAmounts(employee.deductions);
  const totalEmpCost = grossSalary + sumAmounts(employee.employer_contributions);
  return { grossSalary, netPay, totalEmpCost };
}

export function computePeriodTotals(runs: PeriodRun[]) {
  return runs.flatMap(buildPeriodEmployees).reduce(
    (sum, employee) => {
      const computed = employeeComputedTotals(employee);
      return {
        totalBasicSalary: sum.totalBasicSalary + employee.basic_salary,
        totalGross: sum.totalGross + computed.grossSalary,
        totalNetPay: sum.totalNetPay + computed.netPay,
        totalEmpCost: sum.totalEmpCost + computed.totalEmpCost,
        totalPaye: sum.totalPaye + employee.paye,
      };
    },
    { totalBasicSalary: 0, totalGross: 0, totalNetPay: 0, totalEmpCost: 0, totalPaye: 0 }
  );
}

type TypeKey = 'allowance_type_id' | 'deduction_type_id' | 'employer_contribution_type_id';

// One employee's amount for a column type (matched by contract and label or type id).
export const findTypeAmount = (
  items: any[],
  contractId: number | undefined,
  type: any,
  key: TypeKey
): number =>
  items.find(
    (item: any) =>
      item?.employee_contract_id === contractId &&
      (item?.label === type.label || item?.[key] === type[key])
  )?.amount ?? 0;

// Web calculateTotalAmtByType: column total for a type across all employees.
export function totalByType(
  lists: { allowanceTypes: any[]; deductionTypes: any[]; contributionTypes: any[] },
  typeObj: any,
  typeId: number,
  type: 'deduction' | 'allowance' | 'contribution'
): number | undefined {
  if (type === 'allowance') {
    return lists.allowanceTypes.reduce(
      (sum: number, item: any) =>
        item?.allowance_type_id === typeId || item?.label === typeObj?.label
          ? sum + (item?.amount ?? 0)
          : sum,
      0
    );
  }
  if (type === 'deduction') {
    return lists.deductionTypes.reduce(
      (sum: number, item: any) =>
        item?.deduction_type_id === typeId || item?.label === typeObj?.label
          ? sum + (item?.amount ?? 0)
          : sum,
      0
    );
  }
  if (type === 'contribution') {
    // WEB-QUIRK kept: contributions are matched by type id only (no label fallback).
    return lists.contributionTypes.reduce(
      (sum: number, item: any) =>
        item?.employer_contribution_type_id === typeId ? sum + (item?.amount ?? 0) : sum,
      0
    );
  }
  return undefined;
}

// PDF period label: "<Month> <year> - <cost center | Company-wide Run>".
export const periodLabelFor = (
  period: PeriodViewData['period'],
  runs: PeriodRun[],
  monthIdx: number
) =>
  `${(t.common.months as Record<string, string>)[MONTH_KEYS_0[monthIdx]] ?? ''} ${period?.year} - ${
    runs[0]?.cost_center?.name || t.periodView.companyWideRun
  }`;

// Web PayrollPeriodItemAction fetchAllData(): flatten every payslip's lines (tagged with
// the contract id) and collect the distinct allowance / deduction / contribution types.
export function buildPeriodViewData(response: any): PeriodViewData {
  const period = response?.period;
  const runs: PeriodRun[] = response?.runs;

  const linesOf = (key: 'deductions' | 'allowances' | 'employer_contributions') =>
    runs.flatMap((run: any) =>
      run?.payslips?.flatMap((slip: any) =>
        slip[key]?.map((line: any) => ({ ...line, employee_contract_id: slip.contract?.id }))
      )
    );

  const employeeDeductions = linesOf('deductions');
  const employeeAllowances = linesOf('allowances');
  const employeecontributions = linesOf('employer_contributions');

  // WEB-QUIRK kept: de-duplicated by the first type id present, falling back to the label;
  // undefined entries (payslips without lines) are not filtered out first.
  // Mobile: the lookups below read them with optional chaining instead of throwing.
  const getUniqueTypes = (value: any[]) =>
    Array.from(
      new Map(
        value.map((itm) => [
          itm?.deduction_type_id ??
            itm?.allowance_type_id ??
            itm?.employer_contribution_type_id ??
            itm?.label,
          itm,
        ])
      ).values()
    );

  const unique_deductions_types = getUniqueTypes(employeeDeductions);
  const unique_allowances_types = getUniqueTypes(employeeAllowances);
  const unique_contributions_types = getUniqueTypes(employeecontributions);

  return {
    period,
    runs,
    hasTypes: {
      hasAllowances: unique_allowances_types.length > 0,
      hasDeductions: unique_deductions_types.length > 0,
      hasContributions: unique_contributions_types.length > 0,
    },
    employeeTypes: { employeeDeductions, employeeAllowances, employeecontributions },
    uniqueTypes: {
      unique_allowances_types,
      unique_deductions_types,
      unique_contributions_types,
    },
    isLoading: false,
  };
}
