import React, { useState } from 'react';
import { myHrLeaveApi } from '../../../../../api/modules/humanResources/myHr/leave/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { SelectInput, type SelectOption } from '../../../../../components/form/SelectField';
import ProsRqList from '../../../../../components/list/ProsRqList/ProsRqList';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList/types';
import { dictionary } from '../../../../../i18n';
import MyHrLeaveRequestsActionTail from './MyHrLeaveRequestsActionTail';
import MyHrLeaveRequestsListItem from './MyHrLeaveRequestsListItem';

const t = dictionary.myHr.leaves.requests;

// Backend values; only the labels are translated. The first option clears the filter.
const STATUS_OPTIONS: SelectOption[] = [
  { value: '', label: t.allStatuses },
  { value: 'in_review', label: t.statusOptions.inReview },
  { value: 'approved', label: t.statusOptions.approved },
  { value: 'rejected', label: t.statusOptions.rejected },
  { value: 'on hold', label: t.statusOptions.onHold },
];

type Filters = { status: string };
const emptyFilters: Filters = { status: '' };

// Web leaves `status` undefined (not sent) until one is picked.
const fetchPage = ({ status, ...params }: ProsRqPageRequest<Filters>) =>
  myHrLeaveApi.leaveRequests({ ...params, status: status || undefined });

// Port of live-repo leaveRequests/MyHrLeaveRequests.tsx.
export default function MyHrLeaveRequests() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  return (
    <ProsRqList
      title=""
      searchable={false}
      queryKey={['myHr', authOrganization?.organization?.id, 'leaveRequests']}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<MyHrLeaveRequestsActionTail />}
      toolbar={
        <SelectInput
          label={t.status}
          options={STATUS_OPTIONS}
          value={filters.status}
          onChange={(option) => setFilters({ status: option.value })}
        />
      }
      renderItem={(leaveRequest) => <MyHrLeaveRequestsListItem leaveRequest={leaveRequest} />}
      keyExtractor={(leaveRequest) => String(leaveRequest.id)}
      pageSize={10}
    />
  );
}
