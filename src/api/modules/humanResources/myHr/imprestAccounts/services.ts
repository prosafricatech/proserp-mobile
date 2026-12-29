import { api } from '../../../../client';
import type { LedgerStatementResponse, StatementFilters } from '../accountStatement/services';

// Port of live-repo humanResourcesServices.myHrImprestAccounts / myHrImprestAccountStatement
// (BFF: myHr/imprestAccounts/).

export type ImprestLedgerLink = {
  id: number;
  user_id: number;
  ledger_id: number;
  type: string;
  ledger: { id: number; name: string } | null;
};

export const myHrImprestAccountsApi = {
  // Web: myHrImprestAccounts → /api/humanResources/myHr/imprestAccounts → GET /my-ledgers.
  async imprestAccounts() {
    const { data } = await api.get<ImprestLedgerLink[]>('/my-ledgers');
    return data;
  },

  // Web: myHrImprestAccountStatement → /api/humanResources/myHr/imprestAccounts/{id} →
  // GET /my-ledgers/{id}/statement.
  async imprestStatement(ledgerId: number, params: StatementFilters) {
    const { data } = await api.get<LedgerStatementResponse>(`/my-ledgers/${ledgerId}/statement`, {
      params,
    });
    return data;
  },
};
