import { useQuery, useQueryClient } from '@tanstack/react-query';
import { receiptsApi } from '../../../../api/modules/accounts/transactions/receipts/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { customerInvoiceKeys } from '../../customerInvoices/customerInvoiceQueries';

type OrganizationId = number | string | undefined;

// A cost center as GET /accounts/receipts/{id} and GET /accounts/transfers/{id} return it.
export type TransactionCostCenter = { id: number; name: string; type?: string };

// One line of GET /accounts/receipts/{id}: web ReceiptItem (form) and what ReceiptOnScreen and
// ReceiptPDF read.
export type ReceiptItem = {
  credit_ledger_id?: number;
  creditLedgerName: string;
  item_form_ledger_currency_id?: number;
  amount: number;
  description: string;
  // Traceability-only link to the customer invoice the line settles.
  relatable_type?: 'invoice' | null;
  relatable_id?: number | null;
  // 'fuel_voucher_invoice' when the linked invoice is a Fuel Voucher invoice.
  relatable_kind?: string | null;
  relatableNo?: string;
};

// GET /accounts/receipts/{id}: web ReceiptData (the edit form) and the transaction ReceiptOnScreen
// and ReceiptPDF show. It also satisfies receiptHtml's ReceiptDetails.
export type Receipt = {
  id: number;
  voucherNo: string;
  debit_ledger_id?: number;
  debitLedgerName: string;
  reference?: string | null;
  narration?: string | null;
  currency: { id: number; name?: string; code: string };
  exchange_rate?: number;
  cost_centers?: TransactionCostCenter[];
  transactionDate: string;
  items: ReceiptItem[];
  is_reconciled?: boolean;
  creator?: { name: string };
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  system_source?: string | null;
};

// Query keys of one receipt. Web uses ['receipt', id]; mobile scopes it by organization. The
// transactions list (web ['transactions']) belongs to the Transactions screen.
export const receiptKeys = {
  detail: (organizationId: OrganizationId, id: number) =>
    ['accounts', organizationId, 'receipt', id] as const,
  transactions: (organizationId: OrganizationId) =>
    ['accounts', organizationId, 'transactions'] as const,
  recurring: (organizationId: OrganizationId) =>
    ['accounts', organizationId, 'recurringTransactions'] as const,
};

// Web useQuery(['receipt', id], receiptServices.show). Web invalidates it whenever a dialog opens,
// so it is never served from cache (staleTime 0) and the dialogs wait for the fresh copy.
export function useReceiptDetails(id: number | null) {
  const { authOrganization } = useAuth();

  return useQuery({
    queryKey: receiptKeys.detail(authOrganization?.organization.id, id ?? 0),
    queryFn: () => receiptsApi.show<Receipt>(Number(id)),
    enabled: !!id,
    staleTime: 0,
  });
}

// Query refreshes after a receipt changes. Web invalidates ['transactions'] after every change.
export function useInvalidateReceipt() {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // The transactions list alone (an attachment only moves its attachment count).
  const transactions = () =>
    void queryClient.invalidateQueries({ queryKey: receiptKeys.transactions(organizationId) });

  // A receipt was created, edited, deleted, cancelled or reinstated: the list, the customer
  // invoices (they show their linked receipts and unpaid amounts), the receipt itself and, when
  // the form created a schedule instead, the recurring schedules.
  const receiptChanged = ({ id, scheduled = false }: { id?: number; scheduled?: boolean } = {}) => {
    transactions();
    void queryClient.invalidateQueries({ queryKey: customerInvoiceKeys.all(organizationId) });
    if (id) {
      void queryClient.invalidateQueries({ queryKey: receiptKeys.detail(organizationId, id) });
    }
    if (scheduled) {
      void queryClient.invalidateQueries({ queryKey: receiptKeys.recurring(organizationId) });
    }
  };

  return { transactions, receiptChanged };
}
