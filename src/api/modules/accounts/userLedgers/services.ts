import { api } from '../../../client';

// Port of the live calls of live-repo accounts/ledgers/user-ledger-services.js. getMyLedgers is
// ledgersApi.myLedgers (requisitions use it), getUserLedgers is requisitionsApi's
// GET /users/{id}/ledgers, and getUserLedgerPayments is dead on web.

// One row of GET /user-ledgers: a user linked to a ledger (an imprest ledger on web).
export type UserLedgerLink = {
  id: number;
  type: string;
  user?: { id: number; name?: string; email?: string; phone?: string | null };
  ledger?: { id: number; name?: string };
};

export type UserLedgerLinksPage = {
  data: UserLedgerLink[];
  current_page: number;
  last_page: number;
  total: number;
};

export type UserLedgerLinkPayload = {
  user_id: number;
  ledger_id: number;
  type: 'imprest';
};

export const userLedgersApi = {
  // The BFF forwards every query parameter (keyword, page, limit and the optional user_id).
  // Web: userLedgerServices.getUserLedgersList → /api/accountsAndFinance/user-ledgers → GET /user-ledgers.
  async list(params: { keyword: string; page: number; limit: number; user_id?: number }) {
    const { data } = await api.get<UserLedgerLinksPage>('/user-ledgers', { params });
    return data;
  },
  // Web: userLedgerServices.linkUser → /api/accountsAndFinance/user-ledgers (POST) → POST /user-ledgers.
  async link(payload: UserLedgerLinkPayload) {
    const { data } = await api.post<{ message?: string }>('/user-ledgers', payload);
    return data;
  },
  // Web: userLedgerServices.unlinkUser → /api/accountsAndFinance/user-ledgers/{id} → DELETE /user-ledgers/{id}.
  async unlink(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/user-ledgers/${id}`);
    return data;
  },
};
