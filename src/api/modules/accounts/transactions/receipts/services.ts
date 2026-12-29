import { api } from '../../../../client';
import type { TransactionCancellation, TransactionMessage } from '../types';

// Port of live-repo accounts/transactions/receipts/receipt-services.js. The BFF routes live in
// src/app/api/accountsAndFinance/transactions/receipts/ and forward to /accounts/receipts.
// Response types are left to the Receipts slice, which reads these payloads.
export const receiptsApi = {
  // Web: receiptServices.show → /api/accountsAndFinance/transactions/receipts/{id}/show → GET /accounts/receipts/{id}.
  async show<T = Record<string, unknown>>(id: number) {
    const { data } = await api.get<T>(`/accounts/receipts/${id}`);
    return data;
  },
  // Web: receiptServices.add → /api/accountsAndFinance/transactions/receipts/add → POST /accounts/receipts.
  async add(payload: Record<string, unknown>) {
    const { data } = await api.post<TransactionMessage>('/accounts/receipts', payload);
    return data;
  },
  // Web: receiptServices.update → /api/accountsAndFinance/transactions/receipts/{id}/update → PUT /accounts/receipts/{id}.
  async update(payload: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<TransactionMessage>(`/accounts/receipts/${payload.id}`, payload);
    return data;
  },
  // Web: receiptServices.delete → /api/accountsAndFinance/transactions/receipts/{id}/delete → DELETE /accounts/receipts/{id}.
  async remove(id: number) {
    const { data } = await api.delete<TransactionMessage>(`/accounts/receipts/${id}`);
    return data;
  },
  // Web: receiptServices.cancel → /api/accountsAndFinance/transactions/receipts/{id}/cancel → POST /accounts/receipts/{id}/cancel.
  async cancel(id: number, body: TransactionCancellation) {
    const { data } = await api.post<TransactionMessage>(`/accounts/receipts/${id}/cancel`, body);
    return data;
  },
  // Web: receiptServices.reverseCancellation → /api/accountsAndFinance/transactions/receipts/{id}/reverse-cancellation → POST /accounts/receipts/{id}/reverse-cancellation.
  async reverseCancellation(id: number) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/receipts/${id}/reverse-cancellation`
    );
    return data;
  },
  // Web: receiptServices.updateCostCenters → /api/accountsAndFinance/transactions/receipts/{id}/cost-centers → PUT /accounts/receipts/{id}/cost-centers.
  async updateCostCenters(id: number, costCenters: unknown[]) {
    const { data } = await api.put<TransactionMessage>(`/accounts/receipts/${id}/cost-centers`, {
      cost_centers: costCenters,
    });
    return data;
  },
};
