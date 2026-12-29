import { api } from '../../../../client';

// Port of the sale receipt functions in live-repo pos/pos-services.js. Their BFF routes live in
// src/app/api/pos/counter/ and forward to /pos/sale/{id}/receipts and /accounts/receipts/{id}.

type Message = { message?: string };

// A row of GET /pos/sale/{id}/receipts (web SaleReceipts Receipt).
export type SaleReceipt = {
  id: number;
  voucherNo: string;
  transaction_date: string;
  narration?: string | null;
  debit_ledger?: { name: string } | null;
  amount: number;
  currency: { code: string };
};

// GET /accounts/receipts/{id}: what web ReceiptPDF reads.
export type ReceiptDetails = {
  id?: number;
  voucherNo: string;
  reference?: string | null;
  transactionDate: string;
  debitLedgerName: string;
  cost_centers?: { id?: number; name: string }[];
  items: { creditLedgerName: string; description: string; amount: number }[];
  currency: { code: string; name?: string };
  exchange_rate?: number;
  narration?: string | null;
  creator?: { name: string };
  cancelled_at?: string | null;
  cancel_reason?: string | null;
};

// Web SaleReceiptForm values (POST /pos/sale/{id}/receipts sends the whole form, id included).
export type SaleReceiptPayload = {
  id: number;
  debit_ledger_id: number | null;
  amount: number;
  receiptable_amount?: number;
  reference: string;
  narration: string;
  currency_id: number;
  exchange_rate: number;
  transaction_date: string;
};

export const posSaleReceiptsApi = {
  // Web: saleReceipts → /api/pos/counter/{id}/saleReceipts → GET /pos/sale/{id}/receipts.
  async list(saleId: number) {
    const { data } = await api.get<SaleReceipt[]>(`/pos/sale/${saleId}/receipts`);
    return data ?? [];
  },

  // Web: receiptDetails → /api/pos/counter/{id}/receiptDetails → GET /accounts/receipts/{id}.
  async show(id: number) {
    const { data } = await api.get<ReceiptDetails>(`/accounts/receipts/${id}`);
    return data;
  },

  // Web: receiptSale → /api/pos/counter/{id}/receiptSale → POST /pos/sale/{id}/receipts.
  async create(payload: SaleReceiptPayload) {
    const { data } = await api.post<Message>(`/pos/sale/${payload.id}/receipts`, payload);
    return data;
  },

  // Web: deleteReceipt → /api/pos/counter/{id}/deleteReceipt → DELETE /accounts/receipts/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/accounts/receipts/${id}`);
    return data;
  },
};
