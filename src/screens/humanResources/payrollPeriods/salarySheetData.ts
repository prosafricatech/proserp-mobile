// Shared salary-sheet maths. Web repeats these helpers in SalarySheetDialog.tsx,
// SalarySheetPDF.tsx and src/lib/excel/exporters/payroll.tsx; mobile keeps one copy that the
// on-screen table, the HTML (PDF) document and the Excel export all use.
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import type { PayslipComputed } from '../payrollRuns/payslipCalculations';

export type SalarySheetRow = {
  run: PayrollRun;
  computed: PayslipComputed;
};

export type GroupView = 'detailed' | 'merged' | 'hidden';
export type GroupByOption = 'none' | 'department' | 'cost_center';

// A payslip line tagged with the employee it belongs to (web adds employee_contract_id,
// which actually carries the employee id).
export type SheetLine = {
  label?: string;
  amount?: any;
  category?: string;
  allowance_type_id?: number | null;
  deduction_type_id?: number | null;
  employer_contribution_type_id?: number | null;
  employee_contract_id?: number;
  [key: string]: any;
};

export type SheetTotals = {
  basicSalary: number;
  grossSalary: number;
  taxableSalary: number;
  paye: number;
  totalDeductions: number;
  netSalary: number;
  totalEmployerContributions: number;
  totalEmployerCost: number;
};

// Web toLocaleString(undefined, { 2 decimals }).
export const fmt = (value: number) =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const percentOf = (part: number, total: number) => {
  if (!total) return '0%';
  return `${Math.round((part / total) * 100)}%`;
};

export function getEmployeeName(run: PayrollRun) {
  if (!run.employee) return '';
  const employee = run.employee as any;
  if (employee.name) return employee.name as string;
  return [run.employee.first_name, employee.middle_name, run.employee.last_name]
    .filter(Boolean)
    .join(' ');
}

export const getEmployeeNumber = (run: PayrollRun) => (run.employee as any)?.employee_number || '';

export function getDesignation(run: PayrollRun): string {
  if (run.contract?.designation?.title) return run.contract.designation.title;
  if ((run as any).designation) return (run as any).designation;
  if ((run as any).employee?.designation) return (run as any).employee?.designation;
  return '-';
}

// Keyed by label (the displayed column name), not type_id — several system-computed lines
// (Overtime Pay's per-OvertimeType breakdown, Absence Deduction, PAYE) can share one type_id.
export const getUniqueTypes = (value: SheetLine[]): SheetLine[] =>
  value?.length > 0 ? Array.from(new Map(value.map((itm) => [itm?.label, itm])).values()) : [];

// Web calculateTotalAmtByType: allowances/deductions match by label, contributions by type id.
export function calculateTotalAmtByType(
  typeObj: SheetLine,
  typeId: number | null | undefined,
  type: 'deduction' | 'allowance' | 'contribution',
  allowanceRows: SheetLine[],
  deductionRows: SheetLine[],
  contributionRows: SheetLine[]
): number {
  if (type === 'allowance') {
    return allowanceRows.reduce(
      (sum, item) => (item.label === typeObj.label ? sum + item?.amount : sum),
      0
    );
  }
  if (type === 'deduction') {
    return deductionRows.reduce(
      (sum, item) => (item.label === typeObj.label ? sum + item?.amount : sum),
      0
    );
  }
  return contributionRows.reduce(
    (sum, item) => (item?.employer_contribution_type_id === typeId ? sum + item?.amount : sum),
    0
  );
}

// Data cells are summed (not .find()'d): an employee can have several lines under one label.
export const sumEmployeeLines = (
  lines: SheetLine[],
  run: PayrollRun,
  type: SheetLine,
  matchContributionId = false
) =>
  lines
    .filter(
      (itm) =>
        itm.employee_contract_id === run.employee?.id &&
        (itm.label === type.label ||
          (matchContributionId &&
            itm.employer_contribution_type_id === type.employer_contribution_type_id))
    )
    .reduce((sum, itm) => sum + (itm.amount || 0), 0);

export const sumComputedTotals = (rows: SalarySheetRow[]): SheetTotals =>
  rows.reduce(
    (sum, { computed }) => ({
      basicSalary: sum.basicSalary + computed.basicSalary,
      grossSalary: sum.grossSalary + computed.grossSalary,
      taxableSalary: sum.taxableSalary + computed.taxableIncome,
      paye: sum.paye + computed.paye,
      totalDeductions: sum.totalDeductions + computed.totalDeductions,
      netSalary: sum.netSalary + computed.netSalary,
      totalEmployerContributions:
        sum.totalEmployerContributions + computed.totalEmployerContributions,
      totalEmployerCost: sum.totalEmployerCost + computed.totalEmployerCost,
    }),
    {
      basicSalary: 0,
      grossSalary: 0,
      taxableSalary: 0,
      paye: 0,
      totalDeductions: 0,
      netSalary: 0,
      totalEmployerContributions: 0,
      totalEmployerCost: 0,
    }
  );

// One section per Department / Cost Center (sorted by name), or a single unlabeled section.
export function groupSalaryRows(
  rows: SalarySheetRow[],
  groupBy: GroupByOption,
  unassignedLabel: string
): { label: string; rows: SalarySheetRow[] }[] {
  if (groupBy === 'none') return [{ label: '', rows }];
  const labelOf = (run: PayrollRun) =>
    (groupBy === 'department'
      ? (run.employee as any)?.department?.name
      : (run.employee as any)?.cost_center?.name) || unassignedLabel;
  const map = rows.reduce((acc, entry) => {
    const label = labelOf(entry.run);
    if (!acc.has(label)) acc.set(label, []);
    acc.get(label)!.push(entry);
    return acc;
  }, new Map<string, SalarySheetRow[]>());
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, groupRows]) => ({ label, rows: groupRows }));
}

// Lines of one group's employees, for that group's subtotal row.
export function groupLines(
  groupRows: SalarySheetRow[],
  allowances: SheetLine[],
  deductions: SheetLine[],
  contributions: SheetLine[]
) {
  const ids = new Set(groupRows.map((e) => e.run.employee?.id));
  const pick = (lines: SheetLine[]) => lines.filter((a) => ids.has(a.employee_contract_id));
  return {
    allowances: pick(allowances),
    deductions: pick(deductions),
    contributions: pick(contributions),
  };
}

// The payload web posts to /api/exports/excel/payrolls and passes to SalarySheetPDF.
export type SalarySheetExport = {
  organization: any;
  periodLabel: string;
  rows: SalarySheetRow[];
  allowanceTypes: SheetLine[];
  deductionTypes: SheetLine[];
  contributionTypes: SheetLine[];
  groupBy: GroupByOption;
  selectedPeriod: string | null;
  userName: string;
  allDetailed: boolean;
};
