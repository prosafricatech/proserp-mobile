// Shapes of the Accounts reports S8 ports (Cash Flow, Z Report, AP/AR Aging, Debtors/Creditors).
// Web reads them untyped (live-repo accounts/reports/{"cash flow",zReport,agingReport,
// debtorCreditor}); these follow the fields the web components read. Pass them to the generic
// financialReportsApi calls, e.g. financialReportsApi.cashFlow<CashFlowReport>(params).

import type { PeriodFilters, PeriodNode } from './types';

type Id = number | string;

export type CostCenterIds = 'all' | Id[];

export type ReportCostCenter = { id: number; name: string };

// ===== Cash Flow (GET /cash-flow, indirect method) =====

export type CashFlowAggregate = 'day' | 'week' | 'month' | 'quarter' | 'year';

export type CashFlowParams = {
  from: string;
  to: string;
  // null: one column for the whole range.
  aggregate_by: CashFlowAggregate | null;
  cost_center_ids: CostCenterIds;
};

// One amount per period, plus the total of the periods.
export type CashFlowAmount = number | string | null;

export type CashFlowColumns = { values: CashFlowAmount[]; total: CashFlowAmount };

export type CashFlowLedger = CashFlowColumns & { id: number; name: string };

// A statement line; it expands to the ledgers behind it.
export type CashFlowLine = CashFlowColumns & {
  key: string;
  label: string;
  ledgers?: CashFlowLedger[];
};

export type CashFlowReport = {
  filters: { from: string; to: string; cost_centers?: ReportCostCenter[] | null };
  periods: { label: string }[];
  net_profit: CashFlowColumns;
  operating: {
    adjustments: CashFlowLine[];
    working_capital: CashFlowLine[];
    total: CashFlowColumns;
  };
  investing: { lines: CashFlowLine[]; total: CashFlowColumns };
  financing: { lines: CashFlowLine[]; total: CashFlowColumns };
  net_change: CashFlowColumns;
  opening_cash: CashFlowColumns;
  closing_cash: CashFlowColumns;
  // The cash and bank ledgers behind "Cash at end of period".
  cash_accounts: CashFlowLedger[];
  check_difference: number;
  warnings?: string[];
};

// ===== Z Report (GET /tra-z-report, TRA smart EFD) =====

export type ZReportParams = { from: string; to: string };

type ZAmount = number | string | null;

export type ZReportTaxRow = { gross?: ZAmount; net?: ZAmount; tax?: ZAmount };

export type ZReportData = {
  name?: string;
  tin?: string;
  vrn?: string;
  uin?: string;
  taxOffice?: string;
  date?: string;
  time?: string;
  // First and last receipt numbers.
  from?: string | number;
  to?: string | number;
  ticketsFiscal?: ZAmount;
  corrections?: ZAmount;
  totalGross?: ZAmount;
  totaltax?: ZAmount;
  totalNetABC?: ZAmount;
  totalNetDE?: ZAmount;
  // One row per tax group, in A-E order.
  totals?: ZReportTaxRow[];
  filters?: { from?: string; to?: string };
};

// ===== AP/AR Aging (GET /ap-ar-aging-report) =====

export type AgingType = 'payable' | 'receivable';

export type ApArAgingParams = {
  as_at: string;
  type: AgingType;
  cost_center_ids: CostCenterIds;
  only_stakeholder_linked: boolean;
};

export type AgingBucketKey = 'current' | 'days_31_60' | 'days_61_90' | 'days_91_120' | 'over_120';

export type AgingBuckets = Partial<Record<AgingBucketKey, number>>;

export type AgingLedgerRow = {
  ledger_id: number;
  name: string;
  buckets: AgingBuckets;
  total: number;
};

// The Accounts Payable / Receivable ledger group tree (backend AgingReportService::generate).
export type AgingGroup = {
  id: number;
  name: string;
  buckets: AgingBuckets;
  total: number;
  children?: AgingGroup[];
  ledgers?: AgingLedgerRow[];
};

export type ApArAgingData = {
  as_at: string;
  filters: { type?: AgingType; as_at?: string; cost_centers?: ReportCostCenter[] | null };
  group?: AgingGroup | null;
  totals?: AgingBuckets;
  grand_total?: number;
};

// ===== Debtors / Creditors (GET /debtors-report, GET /creditors-report) =====
// The tree nodes use the Opening / Current / Closing shape of the period reports (S7's types).

export type DebtorCreditorType = 'debtors' | 'creditors';

export type DebtorCreditorParams = {
  from: string;
  to: string;
  cost_center_ids: CostCenterIds;
  only_stakeholder_linked: boolean;
  include_zero_balances: boolean;
};

export type DebtorCreditorData = {
  // Debtors are rooted at Accounts Receivable, creditors at Accounts Payable.
  debtors?: PeriodNode | null;
  creditors?: PeriodNode | null;
  total?: PeriodNode | null;
  filters: PeriodFilters;
};
