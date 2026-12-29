import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { recurringTransactionsApi } from '../../../api/modules/accounts/recurringTransactions/services';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { SelectInput } from '../../../components/form/SelectField';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useRecurringKeys } from './recurringQueries';
import RecurringTransactionListItem from './RecurringTransactionListItem';
import type { RecurringScheduleRow } from './recurringUtils';

const t = dictionary.accounts.recurringTransactions;
const access = dictionary.accountsExtra.journalsRecurring.access;

type Filters = { status: string; transaction_type: string };
// Web queryParams start as empty strings and are sent as they are (status=&transaction_type=).
const emptyFilters: Filters = { status: '', transaction_type: '' };

// The "All" entries stand for an empty filter (a list key cannot be an empty string).
const ALL = 'all';
const TYPE_OPTIONS = [
  { value: ALL, label: t.list.labels.allTypes },
  ...Object.entries(t.list.types).map(([value, label]) => ({ value, label })),
];
const STATUS_OPTIONS = [
  { value: ALL, label: t.list.labels.allStatuses },
  ...Object.entries(t.list.status).map(([value, label]) => ({ value, label })),
];

// Port of live-repo accounts/recurringTransactions/RecurringTransactions.tsx (route
// /accounts/recurring-transactions): the schedules list with its keyword, type and status filters.
// There is no create button: schedules come from the transaction forms or from Repeat.
export function RecurringTransactions() {
  const { palette } = useAppTheme();
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const keys = useRecurringKeys();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  if (!organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE)) {
    return <AccessNotice kind="unsubscribed" strings={access} modules={access.accountsModule} />;
  }
  if (!checkOrganizationPermission([PERMISSIONS.RECURRING_TRANSACTIONS_READ])) {
    return <AccessNotice kind="unauthorized" strings={access} />;
  }

  // Web getList({ status, transaction_type, keyword, page, limit }).
  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    recurringTransactionsApi.list<RecurringScheduleRow>({
      status: params.status,
      transaction_type: params.transaction_type,
      keyword: params.keyword,
      page: params.page,
      limit: params.limit,
    });

  return (
    <ProsRqList<RecurringScheduleRow, Filters>
      title={t.list.labels.listHeader}
      queryKey={keys.list}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      searchPlaceholder={t.list.labels.search}
      toolbar={
        <View style={styles.toolbar}>
          <Text style={{ color: palette.textSecondary }}>{t.list.labels.howToCreate}</Text>
          <View style={styles.filters}>
            <View style={styles.filter}>
              <SelectInput
                label={t.list.labels.type}
                options={TYPE_OPTIONS}
                value={filters.transaction_type || ALL}
                onChange={(option) =>
                  setFilters((current) => ({
                    ...current,
                    transaction_type: option.value === ALL ? '' : option.value,
                  }))
                }
              />
            </View>
            <View style={styles.filter}>
              <SelectInput
                label={t.list.labels.status}
                options={STATUS_OPTIONS}
                value={filters.status || ALL}
                onChange={(option) =>
                  setFilters((current) => ({
                    ...current,
                    status: option.value === ALL ? '' : option.value,
                  }))
                }
              />
            </View>
          </View>
        </View>
      }
      renderItem={(schedule) => <RecurringTransactionListItem schedule={schedule} />}
      keyExtractor={(schedule) => String(schedule.id)}
      pageSize={10}
    />
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: 8 },
  filters: { flexDirection: 'row', gap: 8 },
  filter: { flex: 1 },
});
