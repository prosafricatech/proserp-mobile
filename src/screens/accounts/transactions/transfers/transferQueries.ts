import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fundTransfersApi } from '../../../../api/modules/accounts/transactions/transfers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import type { TransactionCostCenter } from '../receipts/receiptQueries';

type OrganizationId = number | string | undefined;

// One line of GET /accounts/transfers/{id}: web TransferItem (form) and what TransferOnScreen
// and TransferPDF read.
export type TransferItem = {
  debit_ledger_id?: number;
  debitLedgerName: string;
  item_form_ledger_currency_id?: number;
  amount: number;
  description: string;
};

// GET /accounts/transfers/{id}: web TransferData (the edit form) and the transaction
// TransferOnScreen and TransferPDF show.
export type Transfer = {
  id: number;
  voucherNo: string;
  credit_ledger_id?: number;
  creditLedgerName: string;
  reference?: string | null;
  narration?: string | null;
  currency: { id: number; name?: string; code: string };
  exchange_rate?: number;
  cost_centers?: TransactionCostCenter[];
  transactionDate: string;
  items: TransferItem[];
  is_reconciled?: boolean;
  creator?: { name: string };
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  system_source?: string | null;
};

// Query keys of one transfer. Web uses ['transfer', id] for the document and ['fundTransfer', id]
// for the edit form; mobile keeps one organization-scoped key for both.
export const transferKeys = {
  detail: (organizationId: OrganizationId, id: number) =>
    ['accounts', organizationId, 'transfer', id] as const,
  transactions: (organizationId: OrganizationId) =>
    ['accounts', organizationId, 'transactions'] as const,
  recurring: (organizationId: OrganizationId) =>
    ['accounts', organizationId, 'recurringTransactions'] as const,
};

// Web useQuery(['transfer', id], fundTransferServices.show). Web invalidates it whenever the edit
// dialog opens, so it is never served from cache (staleTime 0) and the dialogs wait for the fresh
// copy.
export function useTransferDetails(id: number | null) {
  const { authOrganization } = useAuth();

  return useQuery({
    queryKey: transferKeys.detail(authOrganization?.organization.id, id ?? 0),
    queryFn: () => fundTransfersApi.show<Transfer>(Number(id)),
    enabled: !!id,
    staleTime: 0,
  });
}

// Query refreshes after a transfer changes. Web invalidates ['transactions'] after every change.
export function useInvalidateTransfer() {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // The transactions list alone (an attachment only moves its attachment count).
  const transactions = () =>
    void queryClient.invalidateQueries({ queryKey: transferKeys.transactions(organizationId) });

  // A transfer was created, edited, deleted, cancelled or reinstated: the list, the transfer
  // itself and, when the form created a schedule instead, the recurring schedules.
  const transferChanged = ({
    id,
    scheduled = false,
  }: { id?: number; scheduled?: boolean } = {}) => {
    transactions();
    if (id) {
      void queryClient.invalidateQueries({ queryKey: transferKeys.detail(organizationId, id) });
    }
    if (scheduled) {
      void queryClient.invalidateQueries({ queryKey: transferKeys.recurring(organizationId) });
    }
  };

  return { transactions, transferChanged };
}
