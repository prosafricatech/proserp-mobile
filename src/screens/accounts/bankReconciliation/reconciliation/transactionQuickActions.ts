import type { PostTransactionType } from '../../../../api/modules/accounts/bankReconciliation/services';
import { journalsApi } from '../../../../api/modules/accounts/transactions/journals/services';
import { paymentsApi } from '../../../../api/modules/accounts/transactions/payments/services';
import { receiptsApi } from '../../../../api/modules/accounts/transactions/receipts/services';
import { fundTransfersApi } from '../../../../api/modules/accounts/transactions/transfers/services';
import type {
  TransactionCancellation,
  TransactionMessage,
} from '../../../../api/modules/accounts/transactions/types';
import { PERMISSIONS } from '../../../../constants/permissions';

// Port of live-repo accounts/bankReconciliation/reconciliation/transaction-quick-actions.ts.
// Lets an unmatched book entry be cancelled or deleted right from the reconciliation screen.
// Keyed by journals.journalable_type exactly as the backend serializes it, so a journal's own
// record tells the row which service and permissions apply.
export type TransactionQuickActions = {
  // Key of the type's label in dictionary.accounts.forms.bankReconciliation.postTransaction.types.
  type: PostTransactionType;
  cancel: (id: number, reason: string) => Promise<TransactionMessage>;
  delete: (id: number) => Promise<TransactionMessage>;
  cancelPermissions: string[];
  deletePermissions: string[];
};

// WEB-QUIRK: web cancels with { reason, cancellation_date: undefined }, so the request body
// carries only the reason and the backend picks the cancellation date.
const cancellation = (reason: string): TransactionCancellation => ({ reason });

const QUICK_ACTIONS: Record<string, TransactionQuickActions> = {
  'App\\Models\\Accounts\\Transactions\\Payment': {
    type: 'payment',
    cancel: (id, reason) => paymentsApi.cancel(id, cancellation(reason)),
    delete: (id) => paymentsApi.remove(id),
    cancelPermissions: [PERMISSIONS.ACCOUNTS_TRANSACTIONS_CANCEL, PERMISSIONS.PAYMENTS_CANCEL],
    deletePermissions: [PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE, PERMISSIONS.PAYMENTS_DELETE],
  },
  'App\\Models\\Accounts\\Transactions\\Receipt': {
    type: 'receipt',
    cancel: (id, reason) => receiptsApi.cancel(id, cancellation(reason)),
    delete: (id) => receiptsApi.remove(id),
    cancelPermissions: [PERMISSIONS.ACCOUNTS_TRANSACTIONS_CANCEL, PERMISSIONS.RECEIPTS_CANCEL],
    deletePermissions: [PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE, PERMISSIONS.RECEIPTS_DELETE],
  },
  'App\\Models\\Accounts\\Transactions\\FundTransfer': {
    type: 'fund_transfer',
    cancel: (id, reason) => fundTransfersApi.cancel(id, cancellation(reason)),
    delete: (id) => fundTransfersApi.remove(id),
    cancelPermissions: [
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_CANCEL,
      PERMISSIONS.FUND_TRANSFERS_CANCEL,
    ],
    deletePermissions: [
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE,
      PERMISSIONS.FUND_TRANSFERS_DELETE,
    ],
  },
  'App\\Models\\Accounts\\Transactions\\JournalVoucher': {
    type: 'journal_voucher',
    cancel: (id, reason) => journalsApi.cancel(id, cancellation(reason)),
    delete: (id) => journalsApi.remove(id),
    cancelPermissions: [
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_CANCEL,
      PERMISSIONS.JOURNAL_VOUCHERS_CANCEL,
    ],
    deletePermissions: [
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE,
      PERMISSIONS.JOURNAL_VOUCHERS_DELETE,
    ],
  },
};

export const quickActionsFor = (journalableType?: string | null): TransactionQuickActions | null =>
  (journalableType && QUICK_ACTIONS[journalableType]) || null;
