import { useQuery } from '@tanstack/react-query';
import { journalsApi } from '../../../../api/modules/accounts/transactions/journals/services';
import type { CostCenter } from '../../../../api/modules/masters/types';
import { useAuth } from '../../../../auth/AuthProvider';
import type { InvoiceOption } from '../../../../components/form/pickers/InvoicePicker';

// A journal line as the form keeps it (web JournalFormDialogContent / JournalItemForm JournalItem)
// and as GET /accounts/journal_vouchers/{id} returns it (with the ledger names).
export type JournalLine = {
  debit_ledger_id?: number;
  debit_ledger_currency_id?: number;
  credit_ledger_id?: number;
  credit_ledger_currency_id?: number;
  amount: number;
  description: string;
  // Customer Invoice this line settles (e.g. withholding tax withheld by the customer).
  relatable_type?: 'invoice' | null;
  relatable_id?: number | null;
  relatable?: InvoiceOption | null;
  relatableNo?: string;
  debitLedgerName?: string;
  creditLedgerName?: string;
};

// GET /accounts/journal_vouchers/{id}: web JournalData (the form) and JournalOnScreen's Transaction.
export type JournalDetails = {
  id: number;
  voucherNo: string;
  reference?: string | null;
  narration: string;
  currency_id?: number;
  currency: { id: number; name: string; code: string };
  exchange_rate?: number;
  cost_centers: CostCenter[];
  transaction_date: string;
  items: JournalLine[];
  is_reconciled?: boolean;
  creator?: { name: string } | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  system_source?: string | null;
};

// Web ['journal', id], scoped by organization.
export const journalKey = (organizationId: number | string | undefined, id: number) => [
  'accounts',
  organizationId,
  'journal',
  id,
];

// Web useQuery({ queryKey: ['journal', id], queryFn: () => journalServices.show(id) }).
export function useJournalDetails(id: number, enabled = true) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: journalKey(authOrganization?.organization.id, id),
    queryFn: () => journalsApi.show<JournalDetails>(id),
    enabled,
  });
}
