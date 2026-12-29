import type { CostCenter, Currency } from '../../masters/types';

// Shapes shared by the transaction services (payments, receipts, journals, transfers).

// What the backend answers to a create, update, delete, cancel or cost-center update.
export type TransactionMessage = { message?: string };

// Web cancel dialogs send { reason, cancellation_date }. Bank reconciliation's quick cancel sends
// only the reason and lets the backend pick the date.
export type TransactionCancellation = { reason: string; cancellation_date?: string };

// Web TransactionsTypeSelector values. The list BFF sends 'debit' and 'credit' (adjustment notes)
// to /accounts/adjustment-notes/{type}; every other type goes to /accounts/{type}.
export type TransactionListType = string;

// ---- Port of live-repo accounts/transactions/TransactionTypes.tsx ----------------------------

export type TransactionTypes = 'payments' | 'receipts' | 'journal_vouchers' | 'transfers' | string;

type Creator = {
  id: number;
  name: string;
  email: string;
  phone: string;
};

export type BaseTransaction = {
  id: number;
  transaction_date: string;
  narration: string;
  reference: string | null;
  cost_centers: CostCenter[];
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
  creator: Creator;
  currency: Currency;
  voucherNo: string;
  requisitionNo?: number | string;
  requisition_approval_id?: number;
  editable?: boolean;
  attachments_count?: number;
  cancellable?: boolean;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  is_reconciled?: boolean;
  is_system_generated?: boolean;
  system_source?: string | null;
};

export type PaymentTransaction = BaseTransaction & {
  type: 'payment';
  amount: number;
  requisitionNo: string;
  requisition_approval_id: number;
};

export type ReceiptTransaction = BaseTransaction & {
  type: 'receipt';
  amount: number;
  editable?: boolean;
  journals_sum_amount: number;
  receiptable_id: number | null;
  receiptable_type: string | null;
  debit_ledger_id: number;
};

export type JournalVoucherTransaction = BaseTransaction & {
  type: 'journal_voucher';
  amount: number;
  editable?: boolean;
  journals_sum_amount: number;
};

export type TransferTransaction = BaseTransaction & {
  type: 'transfer';
  amount: number;
  journals_sum_amount: number;
  credit_ledger_id: number;
};

export type Transaction =
  PaymentTransaction | ReceiptTransaction | JournalVoucherTransaction | TransferTransaction;
