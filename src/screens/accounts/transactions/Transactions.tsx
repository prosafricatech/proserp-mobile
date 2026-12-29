import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import { transactionsApi } from '../../../api/modules/accounts/transactions/services';
import type { Transaction } from '../../../api/modules/accounts/transactions/types';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { MODULES } from '../../../constants/modules';
import { dictionary } from '../../../i18n';
import {
  TRANSACTION_LIST_TYPES,
  TRANSACTION_TYPE_PERMISSIONS,
  TRANSACTIONS_PAGE_PERMISSIONS,
  transactionKeys,
  type TransactionListType,
} from './transactionHelpers';
import TransactionListItem from './TransactionListItem';
import TransactionsActionTail from './TransactionsActionTail';
import TransactionsTypeSelector from './TransactionsTypeSelector';

// Port of live-repo accounts/transactions/Transactions.tsx and TransactionsList.tsx (route
// /accounts/transactions): payments, receipts, journal vouchers, transfers and debit/credit
// notes in one list, 10 per page, with the type select, a cost-center filter (users with more
// than one cost center), From/To dates (the filter sheet) and the type's "new" button.

const t = dictionary.accountsExtra.transactions;

type Filters = {
  cost_center_ids: (number | string)[];
  from: string | null;
  to: string | null;
};

export function Transactions() {
  const { authOrganization, checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const userCostCenters: CostCenterOption[] = authOrganization?.costCenters ?? [];

  // Web defaultType: the first type the user may see.
  const [type, setType] = useState<TransactionListType>(
    () =>
      TRANSACTION_LIST_TYPES.find((option) =>
        checkOrganizationPermission(TRANSACTION_TYPE_PERMISSIONS[option])
      ) ?? 'payments'
  );
  // Web starts with no cost center filter (its selectedCostCenter effect clears the initial ids).
  const [selectedCostCenters, setSelectedCostCenters] = useState<CostCenterOption[]>([]);
  const [filters, setFilters] = useState<Filters>({ cost_center_ids: [], from: null, to: null });
  // The page shows the snackbars of its forms and rows (a deleted row unmounts with its own).
  const [notice, setNotice] = useState('');

  if (!organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.posExtra.masters.access}
        modules={MODULES.ACCOUNTS_AND_FINANCE}
      />
    );
  }
  if (!checkOrganizationPermission(TRANSACTIONS_PAGE_PERMISSIONS)) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    transactionsApi.list<Transaction>({ ...params, type });

  const hasCreateTail = type !== 'debit' && type !== 'credit';

  return (
    <>
      <ProsRqList<Transaction, Filters>
        title={t.titles[type]}
        queryKey={transactionKeys.list(organizationId, type)}
        fetchPage={fetchPage}
        filters={filters}
        // Web "Clear Filters" resets the dates only; the cost centers stay.
        emptyFilters={{ ...filters, from: null, to: null }}
        onFiltersChange={setFilters}
        pageSize={10}
        actionTail={
          hasCreateTail ? <TransactionsActionTail type={type} onNotice={setNotice} /> : undefined
        }
        toolbar={
          <View style={styles.toolbar}>
            <TransactionsTypeSelector value={type} onChange={setType} />
            {userCostCenters.length > 1 ? (
              // Web CostCenterSelector with allowSameType: any number per type.
              <CostCenterMultiSelect
                label={t.list.costCenters}
                value={selectedCostCenters}
                onChange={(value) => {
                  setSelectedCostCenters(value);
                  setFilters((current) => ({
                    ...current,
                    cost_center_ids: value.map((costCenter) => costCenter.id),
                  }));
                }}
              />
            ) : null}
          </View>
        }
        filterContent={(value, onChange) => (
          <>
            <DateTimeInput
              label={t.list.from}
              value={value.from}
              minDate={authOrganization?.organization.recording_start_date ?? null}
              clearLabel={t.list.clearDate}
              onChange={(from) => onChange({ ...value, from })}
            />
            <DateTimeInput
              label={t.list.to}
              value={value.to}
              minDate={value.from}
              clearLabel={t.list.clearDate}
              onChange={(to) => onChange({ ...value, to })}
            />
          </>
        )}
        renderItem={(transaction) => (
          <TransactionListItem transaction={transaction} type={type} onNotice={setNotice} />
        )}
        keyExtractor={(transaction) => `${type}-${transaction.id}`}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: 4 },
});
