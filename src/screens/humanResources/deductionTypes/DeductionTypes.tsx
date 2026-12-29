import React from 'react';
import {
  deductionTypesApi,
  type DeductionType,
} from '../../../api/modules/humanResources/deductionTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import DeductionTypeActionTail from './DeductionTypeActionTail';
import DeductionTypeListItem from './DeductionTypeListItem';

export function DeductionTypes() {
  const { authOrganization } = useAuth();
  const queryKey = ['humanResources', authOrganization?.organization.id, 'deductionTypes'];

  return (
    <ProsRqList<DeductionType, Record<string, never>>
      title={dictionary.hr.deductionTypes.list.title}
      queryKey={queryKey}
      fetchPage={deductionTypesApi.list}
      filters={{}}
      emptyFilters={{}}
      onFiltersChange={() => undefined}
      actionTail={<DeductionTypeActionTail />}
      renderItem={(deductionType) => <DeductionTypeListItem deductionType={deductionType} />}
      keyExtractor={(deductionType) => String(deductionType.id)}
      pageSize={50}
    />
  );
}
