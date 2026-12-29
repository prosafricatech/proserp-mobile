import dayjs from 'dayjs';
import React, { useState } from 'react';
import { myHrLeaveApi } from '../../../../../api/modules/humanResources/myHr/leave/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { SelectInput, type SelectOption } from '../../../../../components/form/SelectField';
import ProsRqList from '../../../../../components/list/ProsRqList/ProsRqList';
import { dictionary } from '../../../../../i18n';
import MyHrLeaveBalancesListItem from './MyHrLeaveBalancesListItem';

const t = dictionary.myHr.leaves;

// Web: next year and the three before it, newest first.
const YEAR_OPTIONS: SelectOption[] = [
  { value: '', label: t.requests.allYears },
  ...[1, 2, 3, 4].map((_, index) => {
    const year = String(dayjs().year() + 1 - index);
    return { value: year, label: year };
  }),
];

type Filters = { year: string };
const emptyFilters: Filters = { year: '' };

// Port of live-repo leaveBalances/MyHrLeaveBalances.tsx (year picker, no keyword search).
export default function MyHrLeaveBalances() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  return (
    <ProsRqList
      title=""
      searchable={false}
      queryKey={['myHr', authOrganization?.organization?.id, 'leaveBalances']}
      fetchPage={myHrLeaveApi.leaveBalances}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      toolbar={
        <SelectInput
          label={t.balances.selectYear}
          options={YEAR_OPTIONS}
          value={filters.year}
          onChange={(option) => setFilters({ year: option.value })}
        />
      }
      renderItem={(allocation) => <MyHrLeaveBalancesListItem leaveAllocation={allocation} />}
      keyExtractor={(allocation) => String(allocation.id)}
      pageSize={10}
    />
  );
}
