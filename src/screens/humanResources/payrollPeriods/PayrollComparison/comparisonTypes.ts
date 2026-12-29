// Response shape of GET /payroll-reports/comparison (web PayrollComparisonDashboard types).
export type ComparisonMetric = {
  period_a: number;
  period_b: number;
  diff: number;
  pct_change: number | null;
};

export type ComparisonGroupDiffItem = ComparisonMetric & {
  type_id: number | null;
  type_name: string;
  employee_count_a: number;
  employee_count_b: number;
};

export type ComparisonResponse = {
  period_a?: { summary?: { period?: string } };
  period_b?: { summary?: { period?: string } };
  comparison?: {
    total_employees?: ComparisonMetric;
    total_employer_cost?: ComparisonMetric;
    basic_salary?: ComparisonMetric;
    gross_salary?: ComparisonMetric;
    net_salary?: ComparisonMetric;
    employer_contributions_total?: ComparisonMetric;
    allowances?: ComparisonGroupDiffItem[];
    deductions?: ComparisonGroupDiffItem[];
    employer_contributions?: ComparisonGroupDiffItem[];
  };
};
