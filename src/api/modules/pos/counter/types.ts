import type { CostCenter } from '../../masters/types';

// Port of the Counter / Outlet types in live-repo pos/counter/CounterProvider.tsx: the shape
// GET /pos/user_outlets/{userId} returns (outlets the user may sell from).
export type CounterLedger = { id: number; name: string; [key: string]: unknown };

export type Counter = {
  id: number | string;
  name: string;
  description: string | null;
  ledgers: CounterLedger[];
};

export type UserOutlet = {
  id: number | string;
  name: string;
  address: string | null;
  status: string;
  cost_center: CostCenter;
  counters: Counter[];
  stores: { id: number; name: string }[];
  product_category_ids?: number[];
};

// Port of the VFDReceipt interface in live-repo pos/counter/saleReceipt/SaleReceipt.tsx: what
// a sale carries in `vfd_receipt` once it has been posted to TRA's VFD.
export type VfdReceipt = {
  verification_url: string;
  verification_code: string;
  created_at: string;
  receipt_time: string;
  customer_name?: string | null;
  customer_tin?: string | null;
  customer_vrn?: string | null;
};

// Port of the SaleReceipt interface in live-repo pos/counter/SalePDF.tsx: one row of
// GET /pos/sale/{id}/receipts, used by the order statement.
export type SaleReceiptRow = {
  id: number;
  voucherNo: string;
  transaction_date: string;
  narration?: string | null;
  debit_ledger?: { name: string } | null;
  amount: number;
};
