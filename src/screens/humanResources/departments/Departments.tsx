import React from 'react';
import {
  departmentsApi,
  type Department,
} from '../../../api/modules/humanResources/departments/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import DepartmentActionTail from './DepartmentActionTail';
import DepartmentListItem from './DepartmentListItem';

export function Departments() {
  const { authOrganization } = useAuth();
  const queryKey = ['humanResources', authOrganization?.organization.id, 'departments'];

  return (
    <ProsRqList<Department, Record<string, never>>
      title={dictionary.hr.departments.list.title}
      queryKey={queryKey}
      fetchPage={departmentsApi.list}
      filters={{}}
      emptyFilters={{}}
      onFiltersChange={() => undefined}
      actionTail={<DepartmentActionTail />}
      renderItem={(department) => <DepartmentListItem department={department} />}
      keyExtractor={(department) => String(department.id)}
      pageSize={10}
    />
  );
}
