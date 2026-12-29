import { api } from '../../../../client';
import type { TransactionCancellation, TransactionMessage } from '../types';

// Port of live-repo accounts/transactions/tranfers/fund-transfer-services.js. The BFF routes live in
// src/app/api/accountsAndFinance/transactions/transfers/ and forward to /accounts/transfers.
// Response types are left to the Transfers slice, which reads these payloads.
export const fundTransfersApi = {
  // Web: fundTransferServices.show → /api/accountsAndFinance/transactions/transfers/{id}/show → GET /accounts/transfers/{id}.
  async show<T = Record<string, unknown>>(id: number) {
    const { data } = await api.get<T>(`/accounts/transfers/${id}`);
    return data;
  },
  // Web: fundTransferServices.add → /api/accountsAndFinance/transactions/transfers/add → POST /accounts/transfers.
  async add(payload: Record<string, unknown>) {
    const { data } = await api.post<TransactionMessage>('/accounts/transfers', payload);
    return data;
  },
  // Web: fundTransferServices.update → /api/accountsAndFinance/transactions/transfers/{id}/update → PUT /accounts/transfers/{id}.
  async update(payload: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<TransactionMessage>(
      `/accounts/transfers/${payload.id}`,
      payload
    );
    return data;
  },
  // Web: fundTransferServices.delete → /api/accountsAndFinance/transactions/transfers/{id}/delete → DELETE /accounts/transfers/{id}.
  async remove(id: number) {
    const { data } = await api.delete<TransactionMessage>(`/accounts/transfers/${id}`);
    return data;
  },
  // Web: fundTransferServices.cancel → /api/accountsAndFinance/transactions/transfers/{id}/cancel → POST /accounts/transfers/{id}/cancel.
  async cancel(id: number, body: TransactionCancellation) {
    const { data } = await api.post<TransactionMessage>(`/accounts/transfers/${id}/cancel`, body);
    return data;
  },
  // Web: fundTransferServices.reverseCancellation → /api/accountsAndFinance/transactions/transfers/{id}/reverse-cancellation → POST /accounts/transfers/{id}/reverse-cancellation.
  async reverseCancellation(id: number) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/transfers/${id}/reverse-cancellation`
    );
    return data;
  },
  // Web: fundTransferServices.updateCostCenters → /api/accountsAndFinance/transactions/transfers/{id}/cost-centers → PUT /accounts/transfers/{id}/cost-centers.
  async updateCostCenters(id: number, costCenters: unknown[]) {
    const { data } = await api.put<TransactionMessage>(`/accounts/transfers/${id}/cost-centers`, {
      cost_centers: costCenters,
    });
    return data;
  },
};
