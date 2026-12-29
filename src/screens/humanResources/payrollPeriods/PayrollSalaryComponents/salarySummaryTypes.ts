// Response shape of GET /payroll-reports/salary-components-summary
// (web PayrollSalaryComponentsDashboard types).
export type GroupedSummaryItem = {
  type_id?: number | null;
  type_name?: string | null;
  total?: number;
  label?: string;
  name?: string;
};

export type SalarySummaryResponse = {
  summary?: {
    period?: string;
    total_employees?: number;
    total_payroll_runs?: number;
    total_employer_cost?: number;
    cost_centers?: number[];
    generated_at?: string;
  };
  salary_components?: {
    basic_salary?: {
      total?: number;
      average_per_employee?: number;
      employee_count?: number;
    };
    allowances?: GroupedSummaryItem[];
    gross_salary?: number;
  };
  deductions?: GroupedSummaryItem[];
  employer_contributions?: GroupedSummaryItem[];
  net_salary?: {
    total?: number;
    average?: number;
  };
};
