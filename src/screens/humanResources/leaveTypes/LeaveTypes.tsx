import React from 'react';
import {
  leaveTypesApi,
  type LeaveType,
} from '../../../api/modules/humanResources/leaveTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import LeaveTypeActionTail from './LeaveTypeActionTail';
import LeaveTypeListItem from './LeaveTypeListItem';

export function LeaveTypes() {
  const { authOrganization } = useAuth();
  const queryKey = ['humanResources', authOrganization?.organization.id, 'leaveTypes'];

  return (
    <ProsRqList<LeaveType, Record<string, never>>
      title={dictionary.hr.leaveTypes.list.title}
      queryKey={queryKey}
      fetchPage={leaveTypesApi.list}
      filters={{}}
      emptyFilters={{}}
      onFiltersChange={() => undefined}
      actionTail={<LeaveTypeActionTail />}
      renderItem={(leaveType) => <LeaveTypeListItem leaveType={leaveType} />}
      keyExtractor={(leaveType) => String(leaveType.id)}
      pageSize={10}
    />
  );
}
