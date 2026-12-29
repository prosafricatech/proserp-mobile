import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type { TransactionMessage } from '../transactions/types';

// Port of live-repo accounts/recurringTransactions/recurringTransactions-services.js. The BFF
// routes live in src/app/api/accountsAndFinance/recurring-transactions/ and forward to
// /accounts/recurring_transactions. Response shapes are typed by the Recurring Transactions
// slice (see recurringUtils.ts for the schedule form and payload helpers).

export type RecurringTransactionsListParams = {
  status?: string;
  transaction_type?: string;
  keyword?: string;
  page?: number;
  limit?: number;
};

// The transaction types a schedule can repeat, as the from/{type}/{id} route expects them.
export type RecurringSourceType = 'journal_voucher' | 'payment' | 'receipt' | 'fund_transfer';

export const recurringTransactionsApi = {
  // Web: getList → /api/accountsAndFinance/recurring-transactions → GET /accounts/recurring_transactions.
  async list<T = Record<string, unknown>>(params: RecurringTransactionsListParams) {
    const { data } = await api.get<PageResult<T>>('/accounts/recurring_transactions', { params });
    return data;
  },
  // Web: show → /api/accountsAndFinance/recurring-transactions/{id} → GET /accounts/recurring_transactions/{id}.
  async show<T = Record<string, unknown>>(id: number) {
    const { data } = await api.get<T>(`/accounts/recurring_transactions/${id}`);
    return data;
  },
  // Web: create → /api/accountsAndFinance/recurring-transactions → POST /accounts/recurring_transactions.
  // The transaction forms send buildScheduleBody(...) here instead of posting the transaction.
  async create(body: Record<string, unknown>) {
    const { data } = await api.post<TransactionMessage>('/accounts/recurring_transactions', body);
    return data;
  },
  // Web: createFromTransaction → /api/accountsAndFinance/recurring-transactions/from/{type}/{id} → POST /accounts/recurring_transactions/from/{type}/{id}.
  async createFromTransaction({
    type,
    id,
    schedule,
  }: {
    type: RecurringSourceType;
    id: number;
    schedule: Record<string, unknown>;
  }) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/recurring_transactions/from/${type}/${id}`,
      schedule
    );
    return data;
  },
  // Web: update → /api/accountsAndFinance/recurring-transactions/{id} → PUT /accounts/recurring_transactions/{id}.
  async update({ id, body }: { id: number; body: Record<string, unknown> }) {
    const { data } = await api.put<TransactionMessage>(
      `/accounts/recurring_transactions/${id}`,
      body
    );
    return data;
  },
  // Web: pause → /api/accountsAndFinance/recurring-transactions/{id}/pause → POST /accounts/recurring_transactions/{id}/pause.
  async pause(schedule: { id: number }) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/recurring_transactions/${schedule.id}/pause`
    );
    return data;
  },
  // Web: resume → /api/accountsAndFinance/recurring-transactions/{id}/resume → POST /accounts/recurring_transactions/{id}/resume.
  async resume(schedule: { id: number }) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/recurring_transactions/${schedule.id}/resume`
    );
    return data;
  },
  // Web: delete → /api/accountsAndFinance/recurring-transactions/{id} → DELETE /accounts/recurring_transactions/{id}.
  async remove(schedule: { id: number }) {
    const { data } = await api.delete<TransactionMessage>(
      `/accounts/recurring_transactions/${schedule.id}`
    );
    return data;
  },
  // Web: cancelOccurrence → /api/accountsAndFinance/recurring-transactions/{id}/runs/{runId}/cancel → POST /accounts/recurring_transactions/{id}/runs/{runId}/cancel.
  async cancelOccurrence({ id, runId, reason }: { id: number; runId: number; reason: string }) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/recurring_transactions/${id}/runs/${runId}/cancel`,
      { reason }
    );
    return data;
  },
};
