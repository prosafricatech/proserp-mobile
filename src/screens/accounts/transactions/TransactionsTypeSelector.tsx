import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import {
  TRANSACTION_LIST_TYPES,
  TRANSACTION_TYPE_PERMISSIONS,
  type TransactionListType,
} from './transactionHelpers';

// Port of live-repo accounts/transactions/TransactionsTypeSelector.tsx: the list's type select,
// offering the types the user holds any permission of.

const t = dictionary.accountsExtra.transactions.types;

export default function TransactionsTypeSelector({
  value,
  onChange,
}: {
  value: TransactionListType;
  onChange: (type: TransactionListType) => void;
}) {
  const { checkOrganizationPermission } = useAuth();
  const options = TRANSACTION_LIST_TYPES.filter((type) =>
    checkOrganizationPermission(TRANSACTION_TYPE_PERMISSIONS[type])
  ).map((type) => ({ value: type, label: t[type] }));

  return (
    <SelectInput
      label={t.label}
      icon="swap-horizontal"
      options={options}
      value={value}
      onChange={(option) => onChange(option.value as TransactionListType)}
    />
  );
}
