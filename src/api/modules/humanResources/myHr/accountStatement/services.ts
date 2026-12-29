import { api } from '../../../../client';

// Port of live-repo humanResourcesServices.myHrAccountStatement (BFF: myHr/accountStatement).
// The ledger statement types are shared with the imprest account statements.

export type StatementTransaction = {
  transactionDate: string;
  description: string;
  voucherNo: string | null;
  reference: string | null;
  credit: number;
  debit: number;
};

export type LedgerStatementResponse = {
  filters?: {
    from: string | null;
    to: string | null;
    ledger?: { id: number; name: string; code: string | null };
  };
  transactions: StatementTransaction[];
};

export type StatementFilters = {
  from?: string;
  to?: string;
  cost_center_ids?: (number | string)[];
};

export const myHrAccountStatementApi = {
  // The employee's own payable ledger.
  // Web: myHrAccountStatement → /api/humanResources/myHr/accountStatement →
  // GET /me/account-statement.
  async accountStatement(params: StatementFilters) {
    const { data } = await api.get<LedgerStatementResponse>('/me/account-statement', { params });
    return data;
  },
};
