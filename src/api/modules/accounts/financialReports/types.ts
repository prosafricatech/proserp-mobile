// Shapes of the financial-report endpoints (live-repo
// accounts/reports/financial-reports-services.js): the POS reports and the Accounts reports.

type Id = number | string;

// ===== Cashier Report (GET /cashier-report) =====

export type CashierReportParams = {
  from: string;
  to: string;
  ledger_ids?: Id[];
  cost_center_ids: 'all' | Id[];
  detailed: boolean;
};

export type CashierReportTransaction = {
  transactionDate: string;
  voucherNo: string;
  reference: string;
  description: string;
  amount: number;
};

export type CashierReportItem = {
  name: string;
  opening_balance: number;
  incoming_total: number;
  outgoing_total: number;
  closing_balance: number;
  incoming_transactions?: Record<string, CashierReportTransaction>;
  outgoing_transactions?: Record<string, CashierReportTransaction>;
};

// ===== Sales And Cash Summary (GET /pos/sales-and-cash-summary) =====

export type SalesAndCashSummaryParams = {
  from: string;
  to: string;
  cost_center_ids: Id[];
};

export type NamedAmount = { name: string; amount: number };

export type SalesAndCashSummaryData = {
  revenue: number;
  collection_distribution: NamedAmount[];
  credit_sales: NamedAmount[];
  payments_received: NamedAmount[];
  credit_sales_summary?: {
    name: string;
    debit_amount: number;
    credit_amount: number;
    balance: number;
  }[];
  payments: { paid: string; from: string; amount: number }[];
  non_collectible_fuel_vouchers?: NamedAmount[];
};

// ===== Opening / Current / Closing reports (Trial Balance, Balance Sheet, Debtors/Creditors) =====
// Every node (ledger, group, total) carries { opening, current, closing }, each
// { debit, credit, net: { amount, side } } (live-repo accounts/reports/periodColumns.jsx).

export type PeriodNet = { amount: number; side: string };

export type PeriodFigures = {
  debit?: number | null;
  credit?: number | null;
  net?: PeriodNet | null;
};

export type PeriodNode = {
  id?: Id;
  name?: string;
  // The account's normal side ('DR' / 'CR'); report totals have none.
  normal_side?: string | null;
  opening?: PeriodFigures | null;
  current?: PeriodFigures | null;
  closing?: PeriodFigures | null;
  children?: PeriodNode[];
  ledgers?: PeriodNode[];
};

export type PeriodCostCenter = { id: Id; name: string };

// The `filters` block the backend echoes with each report.
export type PeriodFilters = {
  from?: string | null;
  to?: string | null;
  cost_centers?: PeriodCostCenter[];
};

// ===== Income Statement (GET /income-statement-v2) =====

export type IncomeStatementAggregate = 'day' | 'week' | 'month' | 'quarter' | 'year';

export type IncomeStatementParams = {
  from: string;
  to: string;
  cost_center_ids: 'all' | Id[];
  // null (or '' after clearing the select, like web) = one column for the whole period.
  aggregate_by: IncomeStatementAggregate | '' | null;
};

export type IncomeStatementAmount = {
  period: string;
  amount: number;
  start_datetime?: string | null;
  end_datetime?: string | null;
};

// Revenue / direct / indirect expenses are ledger-group trees (only non-zero branches); every
// node, group or leaf, carries its rolled-up amounts per period.
export type IncomeStatementNode = {
  id: Id;
  name?: string;
  ledger_name?: string;
  ledger_id?: number;
  increasesWith?: 'DR' | 'CR';
  amounts?: IncomeStatementAmount[];
  children?: IncomeStatementNode[];
};

export type IncomeStatementData = {
  incomes: IncomeStatementNode[];
  direct_expenses: IncomeStatementNode[];
  indirect_expenses: IncomeStatementNode[];
  // Web also reads these camelCase names first.
  directExpenses?: IncomeStatementNode[];
  indirectExpenses?: IncomeStatementNode[];
  filters: { from: string; to: string; cost_centers: PeriodCostCenter[] };
};

// ===== Balance Sheet (GET /balance-sheet) =====

export type BalanceSheetParams = {
  from: string;
  to: string;
  // Web always sends 'on screen' for the report (and 'excel' for the workbook).
  display_as: string;
  net_only?: boolean;
  closing_only?: boolean;
};

export type BalanceSheetData = {
  balanceSheetData?: PeriodNode[];
  filters: PeriodFilters;
};

// ===== Trial Balance (GET /trial-balance, GET /trial-balance-grouped) =====

export type TrialBalanceParams = {
  from: string;
  to: string;
  cost_center_ids: 'all' | Id[];
};

export type TrialBalanceExcelParams = TrialBalanceParams & {
  net_only: boolean;
  closing_only: boolean;
};

export type TrialBalanceData = {
  ledgers: PeriodNode[];
  totals: PeriodNode;
  filters: PeriodFilters;
};

export type TrialBalanceGroupedData = {
  groups?: PeriodNode[];
  totals: PeriodNode;
  filters: PeriodFilters;
};
