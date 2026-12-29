import React, { useState } from 'react';
import { myHrLoanRequestsApi } from '../../../../api/modules/humanResources/myHr/loanRequests/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import ProsRqList from '../../../../components/list/ProsRqList/ProsRqList';
import type { ProsRqPageRequest } from '../../../../components/list/ProsRqList/types';
import { dictionary } from '../../../../i18n';
import MyHrLoanRequestsListItem from './MyHrLoanRequestsListItem';
import MyHrLoansActionTail from './MyHrLoansActionTail';

const t = dictionary.myHr.loans;

// Backend values; only the labels are translated. The first option clears the filter.
const STATUS_OPTIONS: SelectOption[] = [
  { value: '', label: t.item.allStatuses },
  { value: 'in_review', label: t.statusOptions.inReview },
  { value: 'approved', label: t.statusOptions.approved },
  { value: 'rejected', label: t.statusOptions.rejected },
  { value: 'on hold', label: t.statusOptions.onHold },
];

type Filters = { status: string };
const emptyFilters: Filters = { status: '' };

// Web leaves `status` undefined (not sent) until one is picked.
const fetchPage = ({ status, ...params }: ProsRqPageRequest<Filters>) =>
  myHrLoanRequestsApi.loanRequests({ ...params, status: status || undefined });

// Port of live-repo humanResources/myHr/loansTab/MyHrLoans.tsx.
export default function MyHrLoans() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  return (
    <ProsRqList
      title=""
      searchable={false}
      queryKey={['myHr', authOrganization?.organization?.id, 'loanRequests']}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<MyHrLoansActionTail />}
      toolbar={
        <SelectInput
          label={t.status}
          options={STATUS_OPTIONS}
          value={filters.status}
          onChange={(option) => setFilters({ status: option.value })}
        />
      }
      renderItem={(loanRequest) => <MyHrLoanRequestsListItem loanRequest={loanRequest} />}
      keyExtractor={(loanRequest) => String(loanRequest.id)}
      pageSize={10}
    />
  );
}
