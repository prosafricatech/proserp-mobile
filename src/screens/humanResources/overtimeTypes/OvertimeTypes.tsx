import React from 'react';
import {
  overtimeTypesApi,
  type OvertimeType,
} from '../../../api/modules/humanResources/overtimeTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import OvertimeTypeActionTail from './OvertimeTypeActionTail';
import OvertimeTypeListItem from './OvertimeTypeListItem';

export function OvertimeTypes() {
  const { authOrganization } = useAuth();
  const queryKey = ['humanResources', authOrganization?.organization.id, 'overtimeTypes'];

  return (
    <ProsRqList<OvertimeType, Record<string, never>>
      title={dictionary.hr.overtimeTypes.list.title}
      queryKey={queryKey}
      fetchPage={overtimeTypesApi.list}
      filters={{}}
      emptyFilters={{}}
      onFiltersChange={() => undefined}
      actionTail={<OvertimeTypeActionTail />}
      renderItem={(overtimeType) => <OvertimeTypeListItem overtimeType={overtimeType} />}
      keyExtractor={(overtimeType) => String(overtimeType.id)}
      pageSize={50}
    />
  );
}
