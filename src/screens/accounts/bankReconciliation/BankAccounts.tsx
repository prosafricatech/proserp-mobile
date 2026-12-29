import React, { useState } from 'react';
import {
  bankReconciliationApi,
  type BankAccount,
} from '../../../api/modules/accounts/bankReconciliation/services';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import ProsRqList from '../../../components/list/ProsRqList';
import { MODULES } from '../../../constants/modules';
import { dictionary } from '../../../i18n';
import { bankReconciliationKeys } from './bankReconciliationQueries';
import BankAccountActionTail from './list/BankAccountActionTail';
import BankAccountListItem from './list/BankAccountListItem';

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

// Port of live-repo accounts/bankReconciliation/BankAccounts.tsx and list/BankAccountsList.tsx:
// the bank accounts set up for reconciliation (searchable, 10 per page). Accounts & Finance
// subscribers only.
export function BankAccounts() {
  const { authOrganization, organizationHasSubscribed } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  if (!organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.posExtra.masters.access}
        modules={MODULES.ACCOUNTS_AND_FINANCE}
      />
    );
  }

  return (
    <ProsRqList<BankAccount, Filters>
      title={dictionary.accountsExtra.bankReconciliation.accounts.title}
      queryKey={bankReconciliationKeys.bankAccounts(authOrganization?.organization.id)}
      fetchPage={bankReconciliationApi.bankAccounts}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<BankAccountActionTail />}
      renderItem={(bankAccount) => <BankAccountListItem bankAccount={bankAccount} />}
      keyExtractor={(bankAccount) => String(bankAccount.id)}
      pageSize={10}
    />
  );
}
