import { api } from '../../../client';
import type { PageResult } from '../../masters/types';

// Port of live-repo accounts/transactions/transactions-services.js (the transactions list). The
// BFF route src/app/api/accountsAndFinance/transactions/[type]/route.ts picks the backend path.
export const transactionsApi = {
  // Web: transactionServices.getList → /api/accountsAndFinance/transactions/{type} → GET /accounts/adjustment-notes/{type} (debit, credit) or GET /accounts/{type}.
  async list<T = Record<string, unknown>>({
    type,
    page = 1,
    limit = 10,
    ...params
  }: { type: string; page?: number; limit?: number } & Record<string, unknown>) {
    const path =
      type === 'debit' || type === 'credit'
        ? `/accounts/adjustment-notes/${type}`
        : `/accounts/${type}`;
    const { data } = await api.get<PageResult<T>>(path, { params: { page, limit, ...params } });
    return data;
  },
};
