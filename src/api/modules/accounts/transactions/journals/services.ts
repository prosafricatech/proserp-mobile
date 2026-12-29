import { api } from '../../../../client';
import type { TransactionCancellation, TransactionMessage } from '../types';

// Port of live-repo accounts/transactions/journals/journal-services.js. The BFF routes live in
// src/app/api/accountsAndFinance/transactions/journal/ and forward to /accounts/journal_vouchers.
// Response types are left to the Journals slice, which reads these payloads.
export const journalsApi = {
  // Web: journalServices.show → /api/accountsAndFinance/transactions/journal/{id}/show → GET /accounts/journal_vouchers/{id}.
  async show<T = Record<string, unknown>>(id: number) {
    const { data } = await api.get<T>(`/accounts/journal_vouchers/${id}`);
    return data;
  },
  // Web: journalServices.add → /api/accountsAndFinance/transactions/journal/add → POST /accounts/journal_vouchers.
  async add(payload: Record<string, unknown>) {
    const { data } = await api.post<TransactionMessage>('/accounts/journal_vouchers', payload);
    return data;
  },
  // Web: journalServices.update → /api/accountsAndFinance/transactions/journal/{id}/update → PUT /accounts/journal_vouchers/{id}.
  async update(payload: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<TransactionMessage>(
      `/accounts/journal_vouchers/${payload.id}`,
      payload
    );
    return data;
  },
  // Web: journalServices.delete → /api/accountsAndFinance/transactions/journal/{id}/delete → DELETE /accounts/journal_vouchers/{id}.
  async remove(id: number) {
    const { data } = await api.delete<TransactionMessage>(`/accounts/journal_vouchers/${id}`);
    return data;
  },
  // Web: journalServices.cancel → /api/accountsAndFinance/transactions/journal/{id}/cancel → POST /accounts/journal_vouchers/{id}/cancel.
  async cancel(id: number, body: TransactionCancellation) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/journal_vouchers/${id}/cancel`,
      body
    );
    return data;
  },
  // Web: journalServices.reverseCancellation → /api/accountsAndFinance/transactions/journal/{id}/reverse-cancellation → POST /accounts/journal_vouchers/{id}/reverse-cancellation.
  async reverseCancellation(id: number) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/journal_vouchers/${id}/reverse-cancellation`
    );
    return data;
  },
  // Web: journalServices.updateCostCenters → /api/accountsAndFinance/transactions/journal/{id}/cost-centers → PUT /accounts/journal_vouchers/{id}/cost-centers.
  async updateCostCenters(id: number, costCenters: unknown[]) {
    const { data } = await api.put<TransactionMessage>(
      `/accounts/journal_vouchers/${id}/cost-centers`,
      {
        cost_centers: costCenters,
      }
    );
    return data;
  },
};
