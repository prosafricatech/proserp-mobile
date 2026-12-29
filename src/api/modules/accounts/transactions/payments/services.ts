import { api } from '../../../../client';
import type { TransactionCancellation, TransactionMessage } from '../types';

export type PaymentItem = {
  id?: number;
  debit_ledger_id?: number;
  debitLedgerName?: string;
  ledger?: { id?: number; name?: string };
  credit_ledger_id?: number | null;
  credit_ledger?: { id?: number; name?: string } | null;
  amount: number;
  description?: string;
  remarks?: string;
  requisition_approval_ledger_item_id?: number;
  relatable_type?: 'purchase' | 'bill';
  relatableNo?: string;
};

// GET /accounts/payments/{id} (web PaymentPDF / ApprovedPaymentForm read these fields).
export type Payment = {
  id: number;
  voucherNo: string;
  reference?: string | null;
  transactionDate: string;
  transaction_date?: string;
  credit_ledger_id?: number;
  creditLedgerName?: string;
  currency: { id: number; code: string; name?: string };
  exchange_rate?: number;
  cost_centers: { id: number; name: string }[];
  requisitionNo?: string;
  narration: string;
  creator?: { name?: string };
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  items: PaymentItem[];
};

// A row of GET /approved-requisitions/{id}/payments.
export type ApprovedPaymentRow = {
  id: number;
  transaction_date: string;
  voucherNo: string;
  reference?: string | null;
  narration?: string | null;
  journals_sum_amount?: number;
  currency?: { code?: string };
};

// Port of live-repo accounts/transactions/payments/payment-services.js. The BFF routes live in
// src/app/api/accountsAndFinance/transactions/payments/ and forward to /accounts/payments.
export const paymentsApi = {
  // Web: paymentServices.show → /api/accountsAndFinance/transactions/payments/{id}/show → GET /accounts/payments/{id}.
  async show(id: number) {
    const { data } = await api.get<Payment>(`/accounts/payments/${id}`);
    return data;
  },
  // Web: paymentServices.add → /api/accountsAndFinance/transactions/payments/add → POST /accounts/payments.
  async add(payload: Record<string, unknown>) {
    const { data } = await api.post<TransactionMessage>('/accounts/payments', payload);
    return data;
  },
  // Web: paymentServices.update → /api/accountsAndFinance/transactions/payments/{id}/update → PUT /accounts/payments/{id}.
  async update(payload: { id: number } & Record<string, unknown>) {
    const { data } = await api.put<TransactionMessage>(`/accounts/payments/${payload.id}`, payload);
    return data;
  },
  // Web: paymentServices.delete → /api/accountsAndFinance/transactions/payments/{id}/delete → DELETE /accounts/payments/{id}.
  async remove(id: number) {
    const { data } = await api.delete<TransactionMessage>(`/accounts/payments/${id}`);
    return data;
  },
  // Web: paymentServices.cancel → /api/accountsAndFinance/transactions/payments/{id}/cancel → POST /accounts/payments/{id}/cancel.
  async cancel(id: number, body: TransactionCancellation) {
    const { data } = await api.post<TransactionMessage>(`/accounts/payments/${id}/cancel`, body);
    return data;
  },
  // Web: paymentServices.reverseCancellation → /api/accountsAndFinance/transactions/payments/{id}/reverse-cancellation → POST /accounts/payments/{id}/reverse-cancellation.
  async reverseCancellation(id: number) {
    const { data } = await api.post<TransactionMessage>(
      `/accounts/payments/${id}/reverse-cancellation`
    );
    return data;
  },
  // Web: paymentServices.updateCostCenters → /api/accountsAndFinance/transactions/payments/{id}/cost-centers → PUT /accounts/payments/{id}/cost-centers.
  async updateCostCenters(id: number, costCenters: unknown[]) {
    const { data } = await api.put<TransactionMessage>(`/accounts/payments/${id}/cost-centers`, {
      cost_centers: costCenters,
    });
    return data;
  },
};
