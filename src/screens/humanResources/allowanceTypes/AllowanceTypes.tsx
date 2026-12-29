import React from 'react';
import {
  allowanceTypesApi,
  type AllowanceType,
} from '../../../api/modules/humanResources/allowanceTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import AllowanceTypeActionTail from './AllowanceTypeActionTail';
import AllowanceTypeListItem from './AllowanceTypeListItem';

export function AllowanceTypes() {
  const { authOrganization } = useAuth();
  const queryKey = ['humanResources', authOrganization?.organization.id, 'allowanceTypes'];

  return (
    <ProsRqList<AllowanceType, Record<string, never>>
      title={dictionary.hr.allowanceTypes.list.title}
      queryKey={queryKey}
      fetchPage={allowanceTypesApi.list}
      filters={{}}
      emptyFilters={{}}
      onFiltersChange={() => undefined}
      actionTail={<AllowanceTypeActionTail />}
      renderItem={(allowanceType) => <AllowanceTypeListItem allowanceType={allowanceType} />}
      keyExtractor={(allowanceType) => String(allowanceType.id)}
      pageSize={50}
    />
  );
}
