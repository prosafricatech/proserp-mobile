// Row types from live-repo payrollPeriods/tabs/PayrollPeriodAdvancesTab.tsx.
export interface AdvanceEmployee {
  id: number;
  employee_number: string;
  first_name: string;
  last_name: string;
}

export interface PeriodAdvance {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  amount: number;
  remarks: string | null;
  paid_at: string | null;
  payment_id: number | null;
  employee: AdvanceEmployee;
}

export interface AdvanceImportResult {
  message: string;
  imported: number;
  skipped: number;
  errors: { row: number; error: string }[];
}
